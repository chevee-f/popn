/**
 * Sound Manager Module
 * Handles timer alarm sounds using Web Audio API
 */
const SoundManager = {
    audioContext: null,
    sounds: {
        beep: {
            name: 'Classic Beep',
            play: function(audioContext) {
                const oscillator = audioContext.createOscillator();
                const gainNode = audioContext.createGain();
                
                oscillator.connect(gainNode);
                gainNode.connect(audioContext.destination);
                
                oscillator.frequency.value = 800;
                oscillator.type = 'sine';
                
                gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
                gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.3);
                
                oscillator.start(audioContext.currentTime);
                oscillator.stop(audioContext.currentTime + 0.3);
            }
        },
        chime: {
            name: 'Chime',
            play: function(audioContext) {
                // Play a pleasant chime sequence
                const frequencies = [523.25, 659.25, 783.99]; // C, E, G notes
                const duration = 0.15;
                const startTime = audioContext.currentTime;
                
                frequencies.forEach((freq, index) => {
                    const oscillator = audioContext.createOscillator();
                    const gainNode = audioContext.createGain();
                    
                    oscillator.connect(gainNode);
                    gainNode.connect(audioContext.destination);
                    
                    oscillator.frequency.value = freq;
                    oscillator.type = 'sine';
                    
                    const noteStart = startTime + (index * 0.1);
                    gainNode.gain.setValueAtTime(0, noteStart);
                    gainNode.gain.linearRampToValueAtTime(0.3, noteStart + 0.05);
                    gainNode.gain.exponentialRampToValueAtTime(0.01, noteStart + duration);
                    
                    oscillator.start(noteStart);
                    oscillator.stop(noteStart + duration);
                });
            }
        },
        alert: {
            name: 'Alert',
            play: function(audioContext) {
                // Play an urgent alert tone
                const oscillator = audioContext.createOscillator();
                const gainNode = audioContext.createGain();
                
                oscillator.connect(gainNode);
                gainNode.connect(audioContext.destination);
                
                // Rapid frequency modulation for alert effect
                oscillator.frequency.setValueAtTime(600, audioContext.currentTime);
                oscillator.frequency.exponentialRampToValueAtTime(1200, audioContext.currentTime + 0.1);
                oscillator.frequency.exponentialRampToValueAtTime(600, audioContext.currentTime + 0.2);
                oscillator.type = 'sine';
                
                gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
                gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.3);
                
                oscillator.start(audioContext.currentTime);
                oscillator.stop(audioContext.currentTime + 0.3);
            }
        },
        bell: {
            name: 'Bell',
            play: function(audioContext) {
                // Play a bell-like sound
                const oscillator = audioContext.createOscillator();
                const gainNode = audioContext.createGain();
                
                oscillator.connect(gainNode);
                gainNode.connect(audioContext.destination);
                
                oscillator.frequency.value = 880; // A5 note
                oscillator.type = 'sine';
                
                // Bell-like envelope
                gainNode.gain.setValueAtTime(0, audioContext.currentTime);
                gainNode.gain.linearRampToValueAtTime(0.4, audioContext.currentTime + 0.01);
                gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.5);
                
                oscillator.start(audioContext.currentTime);
                oscillator.stop(audioContext.currentTime + 0.5);
            }
        },
        buzz: {
            name: 'Buzz',
            play: function(audioContext) {
                // Play a buzzing alert sound
                const oscillator = audioContext.createOscillator();
                const gainNode = audioContext.createGain();
                
                oscillator.connect(gainNode);
                gainNode.connect(audioContext.destination);
                
                oscillator.frequency.value = 200;
                oscillator.type = 'square';
                
                // Rapid on/off for buzz effect
                const times = [0, 0.05, 0.1, 0.15, 0.2, 0.25];
                times.forEach((time, index) => {
                    const value = index % 2 === 0 ? 0.3 : 0.05;
                    gainNode.gain.setValueAtTime(value, audioContext.currentTime + time);
                });
                
                oscillator.start(audioContext.currentTime);
                oscillator.stop(audioContext.currentTime + 0.3);
            }
        }
    },

    /**
     * Initialize audio context
     */
    init() {
        try {
            // Create audio context (handle browser differences)
            const AudioContext = window.AudioContext || window.webkitAudioContext;
            if (AudioContext) {
                this.audioContext = new AudioContext();
            }
        } catch (e) {
            console.error('Error initializing audio context:', e);
        }
    },

    /**
     * Resume audio context (required for some browsers)
     */
    resumeContext() {
        if (this.audioContext && this.audioContext.state === 'suspended') {
            this.audioContext.resume();
        }
    },

    /**
     * Play a sound by type
     */
    playSound(soundType) {
        if (!this.audioContext) {
            this.init();
        }
        
        if (!this.audioContext) {
            console.warn('Web Audio API not supported');
            return;
        }

        this.resumeContext();

        const sound = this.sounds[soundType];
        if (sound && sound.play) {
            try {
                sound.play(this.audioContext);
            } catch (e) {
                console.error('Error playing sound:', e);
            }
        } else {
            console.warn(`Sound type "${soundType}" not found`);
        }
    },

    /**
     * Get all available sound types
     */
    getAvailableSounds() {
        return Object.keys(this.sounds).map(key => ({
            id: key,
            name: this.sounds[key].name
        }));
    },

    /**
     * Play sound multiple times (for alarm effect)
     */
    playAlarm(soundType, times = 3, interval = 500) {
        if (times <= 0) return;
        
        this.playSound(soundType);
        
        if (times > 1) {
            setTimeout(() => {
                this.playAlarm(soundType, times - 1, interval);
            }, interval);
        }
    }
};

