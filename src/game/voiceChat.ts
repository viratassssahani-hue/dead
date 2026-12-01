import { multiplayerClient } from './multiplayer';
import { p2pTransport } from './p2p';

export interface VoiceChatSnapshot {
  supported: boolean;
  active: boolean;
  muted: boolean;
  connecting: boolean;
  connectedPeers: number;
  localSpeaking: boolean;
  error: string | null;
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
  ],
};

class VoiceChatManager {
  private localStream: MediaStream | null = null;
  private peers = new Map<string, RTCPeerConnection>();
  private audioEls = new Map<string, HTMLAudioElement>();
  private makingOffer = new Set<string>();
  private listeners = new Set<() => void>();

  private active = false;
  private muted = false;
  private connecting = false;
  private localSpeaking = false;
  private error: string | null = null;

  private audioCtx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private meterTimer: number | null = null;
  private boundToClient = false;

  public bindMultiplayer(): void {
    if (this.boundToClient) return;
    this.boundToClient = true;

    multiplayerClient.subscribe((ev) => {
      const myId = multiplayerClient.getMyId();
      if (ev.type === 'joined_room' || ev.type === 'room_update' || ev.type === 'match_started') {
        if (myId && this.active) {
          const peerIds = ev.room.players.map((p) => p.id).filter((id) => id !== myId);
          void this.syncPeers(myId, peerIds);
        }
      } else if (ev.type === 'voice_signal') {
        if (myId) {
          void this.handleSignal(ev.fromId, myId, ev.signal);
        }
      } else if (ev.type === 'p2p_peers_changed') {
        if (ev.count === 0 && !multiplayerClient.getRoom()) {
          this.stop();
        }
      }
    });
  }

  public subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit(): void {
    for (const fn of this.listeners) {
      try {
        fn();
      } catch {
        // ignore
      }
    }
  }

  public getSnapshot(): VoiceChatSnapshot {
    const supported =
      typeof navigator !== 'undefined' &&
      Boolean(navigator.mediaDevices && navigator.mediaDevices.getUserMedia) &&
      typeof RTCPeerConnection !== 'undefined';

    let connectedPeers = 0;
    for (const pc of this.peers.values()) {
      if (pc.connectionState === 'connected' || pc.iceConnectionState === 'connected') {
        connectedPeers++;
      }
    }

    return {
      supported,
      active: this.active,
      muted: this.muted,
      connecting: this.connecting,
      connectedPeers,
      localSpeaking: this.localSpeaking,
      error: this.error,
    };
  }

  public async start(): Promise<boolean> {
    if (!multiplayerClient.getMyId()) {
      multiplayerClient.connect();
    }
    this.bindMultiplayer();
    if (this.active) return true;
    if (!navigator.mediaDevices?.getUserMedia) {
      this.error = 'Microphone not supported in this browser.';
      this.emit();
      return false;
    }

    this.connecting = true;
    this.error = null;
    this.emit();

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: false,
      });

      this.localStream = stream;
      this.active = true;
      this.muted = false;
      this.connecting = false;
      this.startMicMeter(stream);

      // Attach local audio track to any existing peer connections and renegotiate
      for (const [peerId, pc] of this.peers.entries()) {
        const senders = pc.getSenders();
        for (const track of stream.getAudioTracks()) {
          if (!senders.some((s) => s.track?.id === track.id)) {
            pc.addTrack(track, stream);
          }
        }
        await this.negotiatePeer(peerId, pc);
      }

      const myId = multiplayerClient.getMyId();
      const room = multiplayerClient.getRoom();
      if (myId && room) {
        const peerIds = room.players.map((p) => p.id).filter((id) => id !== myId);
        await this.syncPeers(myId, peerIds);
      } else if (myId && p2pTransport.getOpenPeerCount() > 0) {
        await this.syncPeers(myId, ['p2p_direct_peer']);
      }

      this.emit();
      return true;
    } catch (err) {
      this.connecting = false;
      this.active = false;
      this.error =
        err instanceof Error && err.name === 'NotAllowedError'
          ? 'Microphone permission denied.'
          : 'Could not access microphone.';
      this.emit();
      return false;
    }
  }

  public toggleMute(): void {
    if (!this.active || !this.localStream) return;
    this.muted = !this.muted;
    for (const track of this.localStream.getAudioTracks()) {
      track.enabled = !this.muted;
    }
    if (this.muted) this.localSpeaking = false;
    this.emit();
  }

  public stop(): void {
    this.stopMicMeter();
    for (const peerId of [...this.peers.keys()]) {
      this.closePeer(peerId);
    }
    if (this.localStream) {
      for (const track of this.localStream.getTracks()) {
        track.stop();
      }
      this.localStream = null;
    }
    this.active = false;
    this.muted = false;
    this.connecting = false;
    this.localSpeaking = false;
    this.emit();
  }

  private startMicMeter(stream: MediaStream): void {
    this.stopMicMeter();
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      this.audioCtx = ctx;
      this.analyser = analyser;

      const data = new Uint8Array(analyser.frequencyBinCount);
      this.meterTimer = window.setInterval(() => {
        if (!this.analyser || this.muted || !this.active) {
          if (this.localSpeaking) {
            this.localSpeaking = false;
            this.emit();
          }
          return;
        }
        this.analyser.getByteFrequencyData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) sum += data[i];
        const avg = sum / data.length;
        const speaking = avg > 14;
        if (speaking !== this.localSpeaking) {
          this.localSpeaking = speaking;
          this.emit();
        }
      }, 120);
    } catch {
      // meter optional
    }
  }

  private stopMicMeter(): void {
    if (this.meterTimer !== null) {
      window.clearInterval(this.meterTimer);
      this.meterTimer = null;
    }
    this.analyser = null;
    if (this.audioCtx) {
      void this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }
  }

  private getOrCreatePeer(peerId: string): RTCPeerConnection {
    const existing = this.peers.get(peerId);
    if (existing) return existing;

    const pc = new RTCPeerConnection(RTC_CONFIG);
    this.peers.set(peerId, pc);

    if (this.localStream) {
      for (const track of this.localStream.getAudioTracks()) {
        pc.addTrack(track, this.localStream);
      }
    }

    pc.onicecandidate = (ev) => {
      if (ev.candidate) {
        multiplayerClient.sendVoiceSignal(peerId, {
          type: 'candidate',
          candidate: ev.candidate.toJSON(),
        });
      }
    };

    pc.ontrack = (ev) => {
      const remoteStream = ev.streams[0] || new MediaStream([ev.track]);
      let audio = this.audioEls.get(peerId);
      if (!audio) {
        audio = document.createElement('audio');
        audio.autoplay = true;
        audio.setAttribute('playsinline', 'true');
        audio.style.display = 'none';
        document.body.appendChild(audio);
        this.audioEls.set(peerId, audio);
      }
      audio.srcObject = remoteStream;
      void audio.play().catch(() => {});
      this.emit();
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
        this.closePeer(peerId);
      } else {
        this.emit();
      }
    };

    return pc;
  }

  private closePeer(peerId: string): void {
    const pc = this.peers.get(peerId);
    if (pc) {
      pc.onicecandidate = null;
      pc.ontrack = null;
      pc.close();
      this.peers.delete(peerId);
    }
    const audio = this.audioEls.get(peerId);
    if (audio) {
      audio.srcObject = null;
      audio.remove();
      this.audioEls.delete(peerId);
    }
    this.makingOffer.delete(peerId);
    this.emit();
  }

  private async negotiatePeer(peerId: string, pc: RTCPeerConnection): Promise<void> {
    try {
      this.makingOffer.add(peerId);
      const offer = await pc.createOffer();
      if (pc.signalingState !== 'stable') return;
      await pc.setLocalDescription(offer);
      multiplayerClient.sendVoiceSignal(peerId, {
        type: 'offer',
        sdp: pc.localDescription,
      });
    } catch {
      // ignore negotiation error
    } finally {
      this.makingOffer.delete(peerId);
    }
  }

  public async syncPeers(myId: string, peerIds: string[]): Promise<void> {
    const valid = new Set(peerIds);
    for (const existingId of [...this.peers.keys()]) {
      if (!valid.has(existingId)) {
        this.closePeer(existingId);
      }
    }

    if (!this.active) return;

    for (const peerId of peerIds) {
      if (!peerId || peerId === myId) continue;
      if (!this.peers.has(peerId)) {
        const pc = this.getOrCreatePeer(peerId);
        // Deterministic initiator avoids simultaneous offer glare
        if (myId < peerId || peerId === 'p2p_direct_peer') {
          await this.negotiatePeer(peerId, pc);
        }
      }
    }
  }

  public async handleSignal(
    fromId: string,
    myId: string,
    signal: Record<string, unknown>
  ): Promise<void> {
    if (!fromId || fromId === myId) return;
    const sigType = String(signal.type || '');
    const pc = this.getOrCreatePeer(fromId);
    const polite = myId < fromId;

    try {
      if (sigType === 'offer' && signal.sdp) {
        const offerCollision = this.makingOffer.has(fromId) || pc.signalingState !== 'stable';
        if (offerCollision && !polite) {
          return;
        }
        await pc.setRemoteDescription(
          new RTCSessionDescription(signal.sdp as RTCSessionDescriptionInit)
        );
        if (this.localStream) {
          const senders = pc.getSenders();
          for (const track of this.localStream.getAudioTracks()) {
            if (!senders.some((s) => s.track?.id === track.id)) {
              pc.addTrack(track, this.localStream);
            }
          }
        }
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        multiplayerClient.sendVoiceSignal(fromId, {
          type: 'answer',
          sdp: pc.localDescription,
        });
      } else if (sigType === 'answer' && signal.sdp) {
        if (pc.signalingState === 'have-local-offer') {
          await pc.setRemoteDescription(
            new RTCSessionDescription(signal.sdp as RTCSessionDescriptionInit)
          );
        }
      } else if (sigType === 'candidate' && signal.candidate) {
        await pc.addIceCandidate(
          new RTCIceCandidate(signal.candidate as RTCIceCandidateInit)
        );
      }
    } catch {
      // ignore transient ICE/SDP race
    }
  }
}

export const voiceChat = new VoiceChatManager();
