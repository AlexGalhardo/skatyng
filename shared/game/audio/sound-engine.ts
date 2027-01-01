import type { SimulationEvent } from "../simulation/types.ts";

/**
 * Placeholder rudimentary Web Audio synthesizer for SFX and arcade downhill songs.
 * Muted by default while preparing for future ElevenLabs studio audio integration.
 */
const COIN_SCALE_HZ = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51] as const;

// 16-step upbeat downhill arcade chiptune song (Lead + Bass + Kick/Hat pattern)
const SONG_LEAD_HZ = [
	523.25, 0, 659.25, 783.99, 659.25, 0, 880.0, 783.99, 587.33, 0, 783.99, 880.0, 1046.5, 0, 880.0,
	783.99,
] as const;

const SONG_BASS_HZ = [
	130.81, 130.81, 164.81, 130.81, 146.83, 146.83, 174.61, 146.83, 110.0, 110.0, 130.81, 110.0,
	98.0, 98.0, 123.47, 146.83,
] as const;

const MENU_ARP_HZ = [261.63, 329.63, 392.0, 523.25, 392.0, 329.63, 293.66, 392.0] as const;

export class SoundEngine {
	private ctx: AudioContext | null = null;
	private sfxEnabled = false;
	private musicEnabled = false;
	private windGain: GainNode | null = null;
	private windFilter: BiquadFilterNode | null = null;
	private musicStep = 0;
	private musicTimer = 0;

	public setPreferences(sfxEnabled: boolean, musicEnabled: boolean): void {
		this.sfxEnabled = sfxEnabled;
		this.musicEnabled = musicEnabled;
		if (!this.sfxEnabled && this.windGain && this.ctx) {
			this.windGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
		}
		if (this.sfxEnabled || this.musicEnabled) {
			this.unlock();
		}
	}

	public unlock(): void {
		if (!this.sfxEnabled && !this.musicEnabled) {
			return;
		}
		if (typeof window === "undefined") {
			return;
		}
		if (!this.ctx) {
			const AudioCtor =
				window.AudioContext ??
				(window as unknown as { webkitAudioContext?: typeof AudioContext })
					.webkitAudioContext;
			if (!AudioCtor) {
				return;
			}
			try {
				this.ctx = new AudioCtor();
				this.setupWindLoop();
			} catch {
				this.ctx = null;
			}
		}
		if (this.ctx && this.ctx.state === "suspended") {
			void this.ctx.resume().catch(() => {});
		}
	}

	private setupWindLoop(): void {
		if (!this.ctx) {
			return;
		}
		const bufferSize = this.ctx.sampleRate * 2;
		const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
		const channel = buffer.getChannelData(0);
		for (let i = 0; i < bufferSize; i += 1) {
			channel[i] = Math.random() * 2 - 1;
		}

		const source = this.ctx.createBufferSource();
		source.buffer = buffer;
		source.loop = true;

		const filter = this.ctx.createBiquadFilter();
		filter.type = "bandpass";
		filter.frequency.value = 260;
		filter.Q.value = 1.2;

		const gain = this.ctx.createGain();
		gain.gain.value = 0;

		source.connect(filter);
		filter.connect(gain);
		gain.connect(this.ctx.destination);
		source.start();

		this.windFilter = filter;
		this.windGain = gain;
	}

	public updateAmbience(
		mode: "menu" | "playing" | "paused" | "gameover",
		speed: number,
		grounded: boolean,
		dt: number,
	): void {
		if (!this.ctx || this.ctx.state !== "running") {
			return;
		}

		const isPlaying = mode === "playing";

		if (this.windGain && this.windFilter) {
			const targetGain = isPlaying && this.sfxEnabled ? (grounded ? 0.042 : 0.025) : 0;
			const targetFreq = Math.min(1150, 220 + speed * 14);
			this.windGain.gain.setTargetAtTime(targetGain, this.ctx.currentTime, 0.08);
			this.windFilter.frequency.setTargetAtTime(targetFreq, this.ctx.currentTime, 0.08);
		}

		if (!this.musicEnabled || mode === "paused") {
			return;
		}

		if (isPlaying) {
			// Upbeat placeholder downhill synthetic arcade song (tempo accelerates subtly with speed)
			const stepDuration = Math.max(0.115, 0.165 - (speed - 24) * 0.0011);
			this.musicTimer += dt;
			if (this.musicTimer >= stepDuration) {
				this.musicTimer -= stepDuration;
				const idx = this.musicStep % SONG_LEAD_HZ.length;
				const bass = SONG_BASS_HZ[idx]!;
				const lead = SONG_LEAD_HZ[idx]!;

				this.playTone(bass, "triangle", 0.11, 0.036, bass * 0.99);
				if (lead > 0) {
					this.playTone(lead, "square", 0.09, 0.018);
				}
				if (idx % 4 === 0) {
					// Synthetic punchy kick drum
					this.playTone(135, "sine", 0.08, 0.048, 42);
				} else if (idx % 2 === 1) {
					// Crisp synthetic hi-hat tick
					this.playTone(2800, "square", 0.02, 0.008, 1200);
				}
				this.musicStep += 1;
			}
		} else if (mode === "menu") {
			// Relaxed alpine menu synth arpeggio song
			const stepDuration = 0.26;
			this.musicTimer += dt;
			if (this.musicTimer >= stepDuration) {
				this.musicTimer -= stepDuration;
				const note = MENU_ARP_HZ[this.musicStep % MENU_ARP_HZ.length]!;
				this.playTone(note, "sine", 0.22, 0.022);
				this.musicStep += 1;
			}
		}
	}

	public handleEvents(events: readonly SimulationEvent[]): void {
		if (!this.sfxEnabled || !this.ctx || this.ctx.state !== "running") {
			return;
		}

		for (const event of events) {
			switch (event.type) {
				case "lane_switch":
					this.playTone(260, "sine", 0.07, 0.06, event.direction > 0 ? 340 : 210);
					break;
				case "jump":
					this.playTone(
						event.superJump ? 290 : 220,
						"triangle",
						0.15,
						0.11,
						event.superJump ? 760 : 520,
					);
					break;
				case "duck":
					this.playTone(event.fastFall ? 320 : 200, "sawtooth", 0.1, 0.055, 95);
					break;
				case "land":
					this.playTone(
						event.hardSlam ? 140 : 110,
						"triangle",
						0.09,
						event.hardSlam ? 0.11 : 0.05,
						55,
					);
					break;
				case "coin": {
					const freq = COIN_SCALE_HZ[(event.streak - 1) % COIN_SCALE_HZ.length]!;
					this.playTone(freq, "sine", 0.11, 0.09, freq * 1.25);
					break;
				}
				case "powerup":
					this.playArpeggio([523.25, 659.25, 783.99, 1046.5], 0.055, 0.09);
					break;
				case "near_miss":
					this.playArpeggio([659.25, 987.77], 0.045, 0.08);
					break;
				case "new_best":
					this.playArpeggio([587.33, 739.99, 880, 1174.66], 0.07, 0.11);
					break;
				case "difficulty_milestone":
					this.playArpeggio([440, 554.37, 659.25, 880], 0.05, 0.09);
					break;
				case "shield_break":
					this.playTone(380, "sawtooth", 0.24, 0.14, 90);
					this.playTone(720, "triangle", 0.18, 0.08, 220);
					break;
				case "crash":
					this.playTone(170, "sawtooth", 0.32, 0.18, 42);
					this.playTone(95, "square", 0.24, 0.12, 36);
					break;
				default:
					break;
			}
		}
	}

	private playTone(
		startFreq: number,
		type: OscillatorType,
		duration: number,
		volume: number,
		endFreq?: number,
	): void {
		if (!this.ctx) {
			return;
		}
		const now = this.ctx.currentTime;
		const osc = this.ctx.createOscillator();
		const gain = this.ctx.createGain();
		osc.type = type;
		osc.frequency.setValueAtTime(startFreq, now);
		if (endFreq !== undefined) {
			osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
		}
		gain.gain.setValueAtTime(volume, now);
		gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

		osc.connect(gain);
		gain.connect(this.ctx.destination);
		osc.start(now);
		osc.stop(now + duration + 0.01);
	}

	private playArpeggio(notes: readonly number[], spacing: number, volume: number): void {
		if (!this.ctx) {
			return;
		}
		const baseTime = this.ctx.currentTime;
		for (let i = 0; i < notes.length; i += 1) {
			const freq = notes[i]!;
			const start = baseTime + i * spacing;
			const osc = this.ctx.createOscillator();
			const gain = this.ctx.createGain();
			osc.type = "triangle";
			osc.frequency.setValueAtTime(freq, start);
			gain.gain.setValueAtTime(volume, start);
			gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.15);
			osc.connect(gain);
			gain.connect(this.ctx.destination);
			osc.start(start);
			osc.stop(start + 0.16);
		}
	}

	public dispose(): void {
		if (this.ctx) {
			void this.ctx.close().catch(() => {});
			this.ctx = null;
		}
	}
}
