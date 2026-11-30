export interface BleDeviceSummary {
  supported: boolean;
  connected: boolean;
  deviceName: string | null;
  batteryLevel: number | null;
  error: string | null;
}

export interface DirectP2PPacket {
  fromId: string;
  payload: Record<string, unknown>;
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

class P2PAndBleManager {
  private peers = new Map<string, RTCPeerConnection>();
  private channels = new Map<string, RTCDataChannel>();
  private signalSender: ((targetId: string, signal: Record<string, unknown>) => void) | null = null;
  private messageListeners = new Set<(packet: DirectP2PPacket) => void>();
  private statusListeners = new Set<(count: number) => void>();

  // Manual serverless P2P offer/answer fallback
  private directPc: RTCPeerConnection | null = null;
  private directChannel: RTCDataChannel | null = null;

  // Web Bluetooth state
  private bleState: BleDeviceSummary = {
    supported: typeof navigator !== 'undefined' && 'bluetooth' in navigator,
    connected: false,
    deviceName: null,
    batteryLevel: null,
    error: null,
  };

  public setSignalSender(
    sender: ((targetId: string, signal: Record<string, unknown>) => void) | null
  ): void {
    this.signalSender = sender;
  }

  public onMessage(fn: (packet: DirectP2PPacket) => void): () => void {
    this.messageListeners.add(fn);
    return () => this.messageListeners.delete(fn);
  }

  public onPeerCountChange(fn: (count: number) => void): () => void {
    this.statusListeners.add(fn);
    return () => this.statusListeners.delete(fn);
  }

  public getOpenPeerCount(): number {
    let count = 0;
    for (const ch of this.channels.values()) {
      if (ch.readyState === 'open') count++;
    }
    if (this.directChannel && this.directChannel.readyState === 'open') count++;
    return count;
  }

  private emitPeerCount(): void {
    const c = this.getOpenPeerCount();
    for (const fn of this.statusListeners) fn(c);
  }

  private setupChannel(peerId: string, channel: RTCDataChannel): void {
    this.channels.set(peerId, channel);
    channel.onopen = () => this.emitPeerCount();
    channel.onclose = () => {
      this.channels.delete(peerId);
      this.emitPeerCount();
    };
    channel.onerror = () => {
      this.channels.delete(peerId);
      this.emitPeerCount();
    };
    channel.onmessage = (ev) => {
      try {
        const parsed = JSON.parse(String(ev.data)) as Record<string, unknown>;
        for (const fn of this.messageListeners) {
          fn({ fromId: peerId, payload: parsed });
        }
      } catch {
        // ignore malformed packet
      }
    };
  }

  public async connectToPeer(peerId: string, initiator: boolean): Promise<void> {
    if (this.peers.has(peerId)) return;

    const pc = new RTCPeerConnection(RTC_CONFIG);
    this.peers.set(peerId, pc);

    pc.onicecandidate = (ev) => {
      if (ev.candidate && this.signalSender) {
        this.signalSender(peerId, { type: 'candidate', candidate: ev.candidate.toJSON() });
      }
    };

    pc.onconnectionstatechange = () => {
      if (
        pc.connectionState === 'failed' ||
        pc.connectionState === 'closed' ||
        pc.connectionState === 'disconnected'
      ) {
        this.disconnectPeer(peerId);
      }
    };

    if (initiator) {
      const ch = pc.createDataChannel('deadreign-p2p', {
        ordered: false,
        maxRetransmits: 0,
      });
      this.setupChannel(peerId, ch);

      try {
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        this.signalSender?.(peerId, { type: 'offer', sdp: pc.localDescription });
      } catch {
        this.disconnectPeer(peerId);
      }
    } else {
      pc.ondatachannel = (ev) => {
        this.setupChannel(peerId, ev.channel);
      };
    }
  }

  public async handleSignal(fromId: string, signal: Record<string, unknown>): Promise<void> {
    const sigType = String(signal.type || '');
    if (sigType === 'offer') {
      if (!this.peers.has(fromId)) {
        await this.connectToPeer(fromId, false);
      }
      const pc = this.peers.get(fromId);
      if (!pc) return;
      try {
        await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp as RTCSessionDescriptionInit));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        this.signalSender?.(fromId, { type: 'answer', sdp: pc.localDescription });
      } catch {
        // ignore negotiation race
      }
    } else if (sigType === 'answer') {
      const pc = this.peers.get(fromId);
      if (!pc) return;
      try {
        await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp as RTCSessionDescriptionInit));
      } catch {
        // ignore
      }
    } else if (sigType === 'candidate' && signal.candidate) {
      const pc = this.peers.get(fromId);
      if (!pc) return;
      try {
        await pc.addIceCandidate(new RTCIceCandidate(signal.candidate as RTCIceCandidateInit));
      } catch {
        // ignore late candidate
      }
    }
  }

  public broadcastDirect(payload: Record<string, unknown>): boolean {
    const raw = JSON.stringify(payload);
    let sentAny = false;
    for (const ch of this.channels.values()) {
      if (ch.readyState === 'open') {
        try {
          ch.send(raw);
          sentAny = true;
        } catch {
          // ignore
        }
      }
    }
    if (this.directChannel && this.directChannel.readyState === 'open') {
      try {
        this.directChannel.send(raw);
        sentAny = true;
      } catch {
        // ignore
      }
    }
    return sentAny;
  }

  public sendDirectTo(peerId: string, payload: Record<string, unknown>): boolean {
    const ch = this.channels.get(peerId);
    if (ch && ch.readyState === 'open') {
      try {
        ch.send(JSON.stringify(payload));
        return true;
      } catch {
        return false;
      }
    }
    if (this.directChannel && this.directChannel.readyState === 'open') {
      try {
        this.directChannel.send(JSON.stringify(payload));
        return true;
      } catch {
        return false;
      }
    }
    return false;
  }

  public disconnectPeer(peerId: string): void {
    this.channels.get(peerId)?.close();
    this.channels.delete(peerId);
    this.peers.get(peerId)?.close();
    this.peers.delete(peerId);
    this.emitPeerCount();
  }

  public disconnectAll(): void {
    for (const id of [...this.peers.keys()]) {
      this.disconnectPeer(id);
    }
    this.directChannel?.close();
    this.directChannel = null;
    this.directPc?.close();
    this.directPc = null;
    this.emitPeerCount();
  }

  // === Offline / Serverless Manual WebRTC P2P Pairing ===
  private waitForIceComplete(pc: RTCPeerConnection): Promise<void> {
    if (pc.iceGatheringState === 'complete') return Promise.resolve();
    return new Promise((resolve) => {
      const timeout = window.setTimeout(resolve, 2500);
      pc.onicegatheringstatechange = () => {
        if (pc.iceGatheringState === 'complete') {
          window.clearTimeout(timeout);
          resolve();
        }
      };
    });
  }

  public async createDirectOfferCode(): Promise<string> {
    this.directChannel?.close();
    this.directPc?.close();
    const pc = new RTCPeerConnection(RTC_CONFIG);
    this.directPc = pc;
    const ch = pc.createDataChannel('deadreign-direct', { ordered: false, maxRetransmits: 0 });
    this.directChannel = ch;
    this.bindDirectManualChannel(ch);

    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    await this.waitForIceComplete(pc);
    return btoa(JSON.stringify(pc.localDescription));
  }

  public async acceptDirectOfferCode(encodedOffer: string): Promise<string> {
    this.directChannel?.close();
    this.directPc?.close();
    const pc = new RTCPeerConnection(RTC_CONFIG);
    this.directPc = pc;
    pc.ondatachannel = (ev) => {
      this.directChannel = ev.channel;
      this.bindDirectManualChannel(ev.channel);
    };

    const offerDesc = JSON.parse(atob(encodedOffer.trim())) as RTCSessionDescriptionInit;
    await pc.setRemoteDescription(new RTCSessionDescription(offerDesc));
    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    await this.waitForIceComplete(pc);
    return btoa(JSON.stringify(pc.localDescription));
  }

  public async finalizeDirectAnswerCode(encodedAnswer: string): Promise<void> {
    if (!this.directPc) throw new Error('Create a P2P Offer first.');
    const answerDesc = JSON.parse(atob(encodedAnswer.trim())) as RTCSessionDescriptionInit;
    await this.directPc.setRemoteDescription(new RTCSessionDescription(answerDesc));
  }

  private bindDirectManualChannel(ch: RTCDataChannel): void {
    ch.onopen = () => this.emitPeerCount();
    ch.onclose = () => this.emitPeerCount();
    ch.onmessage = (ev) => {
      try {
        const parsed = JSON.parse(String(ev.data)) as Record<string, unknown>;
        for (const fn of this.messageListeners) {
          fn({ fromId: 'p2p_direct_peer', payload: parsed });
        }
      } catch {
        // ignore
      }
    };
  }

  // === Real Web Bluetooth (BLE) Device / Controller Discovery ===
  public getBleState(): BleDeviceSummary {
    return { ...this.bleState };
  }

  public async scanBluetoothDevice(): Promise<BleDeviceSummary> {
    const nav = navigator as Navigator & {
      bluetooth?: {
        requestDevice: (opts: {
          acceptAllDevices?: boolean;
          optionalServices?: string[];
        }) => Promise<{
          name?: string;
          gatt?: {
            connect: () => Promise<{
              getPrimaryService: (svc: string) => Promise<{
                getCharacteristic: (c: string) => Promise<{
                  readValue: () => Promise<DataView>;
                }>;
              }>;
            }>;
          };
        }>;
      };
    };

    if (!nav.bluetooth) {
      this.bleState = {
        supported: false,
        connected: false,
        deviceName: null,
        batteryLevel: null,
        error: 'Web Bluetooth requires Chrome/Edge on Android or Desktop over HTTPS.',
      };
      return this.getBleState();
    }

    try {
      const device = await nav.bluetooth.requestDevice({
        acceptAllDevices: true,
        optionalServices: [
          'battery_service',
          'device_information',
          '00001812-0000-1000-8000-00805f9b34fb',
        ],
      });

      let batteryLevel: number | null = null;
      if (device.gatt) {
        try {
          const server = await device.gatt.connect();
          try {
            const batterySvc = await server.getPrimaryService('battery_service');
            const char = await batterySvc.getCharacteristic('battery_level');
            const val = await char.readValue();
            batteryLevel = val.getUint8(0);
          } catch {
            // Device may not expose battery service
          }
        } catch {
          // GATT connect optional; device was still discovered/selected
        }
      }

      this.bleState = {
        supported: true,
        connected: true,
        deviceName: device.name || 'BLE Game Device',
        batteryLevel,
        error: null,
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Bluetooth scan cancelled.';
      this.bleState = {
        supported: true,
        connected: false,
        deviceName: null,
        batteryLevel: null,
        error: message,
      };
    }

    return this.getBleState();
  }
}

export const p2pTransport = new P2PAndBleManager();
