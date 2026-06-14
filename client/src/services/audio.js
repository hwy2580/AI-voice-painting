/**
 * 音频服务 - 录音 + TTS
 */

/** @enum {string} */
export const RecordingState = Object.freeze({
  IDLE: 'idle',
  LISTENING: 'listening',
  RECORDING: 'recording',
  PROCESSING: 'processing',
});

/**
 * VoiceRecorder - 麦克风录音，带 VAD 静音检测
 */
export class VoiceRecorder {
  constructor({ silenceTimeout = 1500, onStateChange = null } = {}) {
    this.silenceTimeout = silenceTimeout;
    this.onStateChange = onStateChange;

    /** @type {RecordingState} */
    this.state = RecordingState.IDLE;

    /** @type {MediaStream | null} */
    this.stream = null;

    /** @type {MediaRecorder | null} */
    this.mediaRecorder = null;

    /** @type {AudioContext | null} */
    this.audioContext = null;

    /** @type {AnalyserNode | null} */
    this.analyser = null;

    /** @type {number | null} */
    this._silenceTimer = null;

    /** @type {number | null} */
    this._rafId = null;

    /** @type {Blob[]} */
    this._chunks = [];

    /** @type {((blob: Blob) => void) | null} */
    this._resolveStop = null;
  }

  /**
   * @param {RecordingState} newState
   */
  _setState(newState) {
    this.state = newState;
    this.onStateChange?.(newState);
  }

  /**
   * 请求麦克风权限并开始监听音量（VAD 阶段）
   * @returns {Promise<void>}
   */
  async startListening() {
    if (this.state !== RecordingState.IDLE) {
      throw new Error(`Cannot startListening in state: ${this.state}`);
    }

    this._setState(RecordingState.LISTENING);

    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (err) {
      this._setState(RecordingState.IDLE);
      throw new Error('无法访问麦克风: ' + err.message);
    }

    // Set up analyser for VAD
    this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
    const source = this.audioContext.createMediaStreamSource(this.stream);
    this.analyser = this.audioContext.createAnalyser();
    this.analyser.fftSize = 256;
    source.connect(this.analyser);

    // Start monitoring volume
    this._monitorVolume();
  }

  /**
   * 持续监测麦克风音量，检测到声音后自动开始录音
   */
  _monitorVolume() {
    const dataArray = new Uint8Array(this.analyser.frequencyBinCount);

    const check = () => {
      if (this.state !== RecordingState.LISTENING) return;

      this.analyser.getByteFrequencyData(dataArray);
      const average = dataArray.reduce((sum, v) => sum + v, 0) / dataArray.length;

      // Sound detected - start recording
      if (average > 10) {
        this._startRecordingInternal();
        return;
      }

      this._rafId = requestAnimationFrame(check);
    };

    this._rafId = requestAnimationFrame(check);
  }

  /**
   * 内部方法：开始 MediaRecorder 录音
   */
  _startRecordingInternal() {
    if (this._rafId) {
      cancelAnimationFrame(this._rafId);
      this._rafId = null;
    }

    this._setState(RecordingState.RECORDING);
    this._chunks = [];

    const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
      ? 'audio/webm;codecs=opus'
      : 'audio/webm';

    this.mediaRecorder = new MediaRecorder(this.stream, { mimeType });

    this.mediaRecorder.ondataavailable = (e) => {
      if (e.data.size > 0) {
        this._chunks.push(e.data);
      }
    };

    this.mediaRecorder.onstop = () => {
      const blob = new Blob(this._chunks, { type: mimeType });
      this._chunks = [];
      if (this._resolveStop) {
        this._resolveStop(blob);
        this._resolveStop = null;
      }
    };

    this.mediaRecorder.start(100); // collect data every 100ms

    // Start silence detection
    this._startSilenceDetection();
  }

  /**
   * 开始静音检测：如果连续 silenceTimeout 毫秒无声音则自动停止录音
   */
  _startSilenceDetection() {
    const dataArray = new Uint8Array(this.analyser.frequencyBinCount);

    const check = () => {
      if (this.state !== RecordingState.RECORDING) return;

      this.analyser.getByteFrequencyData(dataArray);
      const average = dataArray.reduce((sum, v) => sum + v, 0) / dataArray.length;

      if (average < 5) {
        // Silence detected
        if (!this._silenceTimer) {
          this._silenceTimer = setTimeout(() => {
            this.stopRecording();
          }, this.silenceTimeout);
        }
      } else {
        // Sound detected - reset silence timer
        if (this._silenceTimer) {
          clearTimeout(this._silenceTimer);
          this._silenceTimer = null;
        }
      }

      this._rafId = requestAnimationFrame(check);
    };

    this._rafId = requestAnimationFrame(check);
  }

  /**
   * 停止录音并返回音频 Blob
   * @returns {Promise<Blob>}
   */
  stopRecording() {
    return new Promise((resolve, reject) => {
      if (this.state !== RecordingState.RECORDING) {
        reject(new Error(`Cannot stopRecording in state: ${this.state}`));
        return;
      }

      this._setState(RecordingState.PROCESSING);
      this._resolveStop = resolve;

      // Clear timers
      if (this._silenceTimer) {
        clearTimeout(this._silenceTimer);
        this._silenceTimer = null;
      }
      if (this._rafId) {
        cancelAnimationFrame(this._rafId);
        this._rafId = null;
      }

      // Stop recorder
      if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
        this.mediaRecorder.stop();
      }

      // Clean up stream tracks
      this._cleanup();
    });
  }

  /**
   * 释放资源并重置状态
   */
  _cleanup() {
    if (this.stream) {
      this.stream.getTracks().forEach((track) => track.stop());
      this.stream = null;
    }
    if (this.audioContext && this.audioContext.state !== 'closed') {
      this.audioContext.close().catch(() => {});
      this.audioContext = null;
    }
    this.analyser = null;
    this.mediaRecorder = null;
    this._setState(RecordingState.IDLE);
  }

  /**
   * 强制取消录音，释放所有资源
   */
  cancel() {
    if (this._silenceTimer) {
      clearTimeout(this._silenceTimer);
      this._silenceTimer = null;
    }
    if (this._rafId) {
      cancelAnimationFrame(this._rafId);
      this._rafId = null;
    }
    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      this.mediaRecorder.stop();
    }
    this._resolveStop = null;
    this._cleanup();
  }
}

/**
 * BrowserASR - 浏览器内置语音识别（Web Speech API）
 */
export class BrowserASR {
  constructor({ lang = 'zh-CN', onResult = null, onError = null, onEnd = null } = {}) {
    this.lang = lang;
    this.onResult = onResult;
    this.onError = onError;
    this.onEnd = onEnd;
    this.isListening = false;

    // 创建识别实例
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      this.recognition = new SpeechRecognition();
      this.recognition.lang = this.lang;
      this.recognition.continuous = false;
      this.recognition.interimResults = false;

      this.recognition.onresult = (event) => {
        const result = event.results[0];
        const transcript = result[0].transcript;
        const confidence = result[0].confidence;
        this.isListening = false;
        this.onResult?.({ text: transcript, confidence });
      };

      this.recognition.onerror = (event) => {
        this.isListening = false;
        this.onError?.(event.error);
      };

      this.recognition.onend = () => {
        this.isListening = false;
        this.onEnd?.();
      };
    } else {
      this.recognition = null;
    }
  }

  /**
   * 检查浏览器是否支持 Web Speech API
   * @returns {boolean}
   */
  static isSupported() {
    return !!(window.SpeechRecognition || window.webkitSpeechRecognition);
  }

  /**
   * 开始语音识别
   */
  start() {
    if (!this.recognition) {
      throw new Error('浏览器不支持语音识别');
    }

    this.recognition.start();
    this.isListening = true;
  }

  /**
   * 停止语音识别
   */
  stop() {
    if (this.recognition) {
      this.recognition.stop();
      this.isListening = false;
    }
  }

  /**
   * 取消语音识别
   */
  abort() {
    if (this.recognition) {
      this.recognition.abort();
      this.isListening = false;
    }
  }
}

/**
 * TTSPlayer - 浏览器语音合成
 */
export class TTSPlayer {
  constructor() {
    /** @type {SpeechSynthesisUtterance | null} */
    this._currentUtterance = null;
  }

  /**
   * 朗读文本
   * @param {string} text
   * @param {object} [options]
   * @param {string} [options.lang] 语言，默认 'zh-CN'
   * @param {number} [options.rate] 语速 0.1-10，默认 1
   * @param {number} [options.pitch] 音调 0-2，默认 1
   * @returns {Promise<void>}
   */
  speak(text, { lang = 'zh-CN', rate = 1, pitch = 1 } = {}) {
    return new Promise((resolve, reject) => {
      if (!window.speechSynthesis) {
        reject(new Error('浏览器不支持语音合成'));
        return;
      }

      // Cancel any ongoing speech
      this.stop();

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = lang;
      utterance.rate = rate;
      utterance.pitch = pitch;

      utterance.onend = () => {
        this._currentUtterance = null;
        resolve();
      };

      utterance.onerror = (e) => {
        this._currentUtterance = null;
        if (e.error === 'canceled') {
          resolve(); // Cancellation is not an error
        } else {
          reject(new Error('语音合成错误: ' + e.error));
        }
      };

      this._currentUtterance = utterance;
      window.speechSynthesis.speak(utterance);
    });
  }

  /**
   * 停止当前语音
   */
  stop() {
    if (window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    this._currentUtterance = null;
  }
}

/**
 * ServerASR - 服务端语音识别
 */
export class ServerASR {
  constructor({ onResult = null, onError = null } = {}) {
    this.onResult = onResult;
    this.onError = onError;
  }

  /**
   * 发送音频到服务端进行识别
   * @param {Blob} audioBlob - 录音数据
   */
  async recognize(audioBlob) {
    try {
      const { serverASR } = await import('./api.js');
      const result = await serverASR(audioBlob);
      this.onResult?.(result);
      return result;
    } catch (error) {
      this.onError?.(error.message);
      throw error;
    }
  }
}

/**
 * ServerTTS - 服务端语音合成
 */
export class ServerTTS {
  /**
   * 播放服务端合成的语音
   * @param {string} text - 要播放的文本
   * @returns {Promise<void>}
   */
  async speak(text) {
    try {
      const { serverTTS } = await import('./api.js');
      const base64Audio = await serverTTS(text);

      // 将 base64 转为 Blob 并播放
      const binary = atob(base64Audio);
      const array = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        array[i] = binary.charCodeAt(i);
      }
      const audioBlob = new Blob([array], { type: 'audio/mp3' });
      const audioUrl = URL.createObjectURL(audioBlob);

      return new Promise((resolve, reject) => {
        const audio = new Audio(audioUrl);
        audio.onended = () => {
          URL.revokeObjectURL(audioUrl);
          resolve();
        };
        audio.onerror = (e) => {
          URL.revokeObjectURL(audioUrl);
          reject(new Error('音频播放失败'));
        };
        audio.play();
      });
    } catch (error) {
      console.error('TTS 播放错误:', error);
      throw error;
    }
  }

  stop() {
    const audios = document.querySelectorAll('audio');
    audios.forEach(a => { a.pause(); a.currentTime = 0; });
  }
}
