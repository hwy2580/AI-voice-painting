/**
 * 音频服务 - 实时 ASR + TTS
 */
import { pinyin } from 'pinyin-pro';

/**
 * TTSPlayer - 浏览器语音合成
 */
export class TTSPlayer {
  constructor() { this._current = null; }

  speak(text, { lang = 'zh-CN', rate = 1, pitch = 1 } = {}) {
    return new Promise((resolve, reject) => {
      if (!window.speechSynthesis) { reject(new Error('浏览器不支持语音合成')); return; }
      this.stop();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = lang; u.rate = rate; u.pitch = pitch;
      u.onend = () => { this._current = null; resolve(); };
      u.onerror = (e) => { this._current = null; e.error === 'canceled' ? resolve() : reject(new Error('语音合成错误: ' + e.error)); };
      this._current = u;
      window.speechSynthesis.speak(u);
    });
  }

  stop() { if (window.speechSynthesis) window.speechSynthesis.cancel(); this._current = null; }
}

/**
 * ServerTTS - 服务端语音合成
 */
export class ServerTTS {
  async speak(text) {
    try {
      const { serverTTS } = await import('./api.js');
      const base64Audio = await serverTTS(text);
      const binary = atob(base64Audio);
      const array = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) array[i] = binary.charCodeAt(i);
      const audioUrl = URL.createObjectURL(new Blob([array], { type: 'audio/mp3' }));

      return new Promise((resolve, reject) => {
        const audio = new Audio(audioUrl);
        audio.onended = () => { URL.revokeObjectURL(audioUrl); resolve(); };
        audio.onerror = () => { URL.revokeObjectURL(audioUrl); reject(new Error('音频播放失败')); };
        audio.play();
      });
    } catch (error) {
      console.error('TTS 播放错误:', error);
      throw error;
    }
  }

  stop() { document.querySelectorAll('audio').forEach(a => { a.pause(); a.currentTime = 0; }); }
}

/**
 * RealtimeASR - 基于 WebSocket 的实时语音识别（服务端 VAD）
 *
 * 支持两种模式：
 * 1. 普通模式：点击录音 → 识别 → 返回结果
 * 2. 唤醒词模式：持续监听 → 检测唤醒词 → 识别命令 → 自动回到监听
 *
 * 流程：
 * 1. start() → 连接 WebSocket，开始采集 PCM 音频并流式发送
 * 2. 服务端 VAD 检测到说话 → speech_started 事件
 * 3. 服务端 VAD 检测到静音 → speech_stopped + transcription.completed 事件
 * 4. 根据模式处理识别结果
 */
export class RealtimeASR {
  /**
   * @param {Object} options
   * @param {string} options.wakeWord - 唤醒词（如"小绘小绘"），为空则使用普通模式
   * @param {string[]} options.stopWords - 停止词列表（如["停止", "退出"]）
   * @param {number} options.sensitivity - 灵敏度（0-100，默认 60）
   * @param {Function} options.onWakeWord - 检测到唤醒词时回调
   * @param {Function} options.onCommand - 识别到命令时回调（唤醒词模式）
   * @param {Function} options.onResult - 识别结果回调（普通模式）
   * @param {Function} options.onError - 错误回调
   * @param {Function} options.onSpeechStart - 说话开始回调
   * @param {Function} options.onSpeechEnd - 说话结束回调
   * @param {Function} options.onClose - 连接关闭回调
   * @param {Function} options.onModeChange - 模式变化回调
   */
  constructor({
    wakeWord = '',
    stopWords = ['停止', '退出', '关闭'],
    sensitivity = 60,
    onWakeWord = null,
    onCommand = null,
    onResult = null,
    onError = null,
    onSpeechStart = null,
    onSpeechEnd = null,
    onClose = null,
    onModeChange = null,
  } = {}) {
    this.wakeWord = wakeWord;
    this.stopWords = stopWords;
    this.sensitivity = sensitivity;
    this.onWakeWord = onWakeWord;
    this.onCommand = onCommand;
    this.onResult = onResult;
    this.onError = onError;
    this.onSpeechStart = onSpeechStart;
    this.onSpeechEnd = onSpeechEnd;
    this.onClose = onClose;
    this.onModeChange = onModeChange;

    this.ws = null;
    this.audioContext = null;
    this.stream = null;
    this.workletNode = null;
    this.isRunning = false;
    this._ready = false;
    this._sending = false;

    // 唤醒词模式相关
    this._hasWakeWord = !!wakeWord;
    this._mode = 'waiting'; // 'waiting' | 'listening'
    this._pinyinCache = new Map(); // 拼音缓存
    this._wakeWordPinyin = wakeWord ? this._textToPinyin(wakeWord) : '';
  }

  /**
   * 当前模式
   */
  get mode() {
    return this._mode;
  }

  /**
   * 是否在唤醒词模式
   */
  get isWakeWordMode() {
    return this._hasWakeWord;
  }

  /**
   * 文本转拼音（带缓存）
   */
  _textToPinyin(text) {
    if (!text) return '';
    if (this._pinyinCache.has(text)) {
      return this._pinyinCache.get(text);
    }
    const result = pinyin(text, { toneType: 'none', type: 'array' }).join('');
    this._pinyinCache.set(text, result);
    return result;
  }

  /**
   * 计算字符串相似度（Levenshtein 距离）
   */
  _similarity(a, b) {
    if (!a || !b) return 0;
    if (a === b) return 1;

    const lenA = a.length;
    const lenB = b.length;
    const matrix = Array(lenA + 1).fill(null).map(() => Array(lenB + 1).fill(null));

    for (let i = 0; i <= lenA; i++) matrix[i][0] = i;
    for (let j = 0; j <= lenB; j++) matrix[0][j] = j;

    for (let i = 1; i <= lenA; i++) {
      for (let j = 1; j <= lenB; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        matrix[i][j] = Math.min(
          matrix[i - 1][j] + 1,
          matrix[i][j - 1] + 1,
          matrix[i - 1][j - 1] + cost
        );
      }
    }

    const maxLen = Math.max(lenA, lenB);
    return maxLen === 0 ? 1 : 1 - matrix[lenA][lenB] / maxLen;
  }

  /**
   * 启动实时语音识别
   */
  async start() {
    if (this.isRunning) return;
    this.isRunning = true;

    // 1. 获取麦克风
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          sampleRate: 16000,
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
        },
      });
    } catch (e) {
      this.isRunning = false;
      throw new Error('无法访问麦克风: ' + e.message);
    }

    // 2. 连接 WebSocket
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/api/asr/stream`;

    return new Promise((resolve, reject) => {
      this.ws = new WebSocket(wsUrl);

      this.ws.onopen = () => {
        console.log('[RealtimeASR] WebSocket 已连接');
        // 通知服务端开启持续会话模式
        if (this._hasWakeWord) {
          this.ws.send(JSON.stringify({ type: 'config', keepAlive: true }));
        }
      };

      this.ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          this._handleEvent(data, resolve);
        } catch (e) {
          console.error('[RealtimeASR] 解析消息失败:', e);
        }
      };

      this.ws.onerror = (err) => {
        console.error('[RealtimeASR] WebSocket 错误:', err);
        this.isRunning = false;
        reject(new Error('WebSocket 连接失败'));
      };

      this.ws.onclose = () => {
        console.log('[RealtimeASR] WebSocket 已关闭');
        this.isRunning = false;
        this._cleanup();
        this.onClose?.();
      };
    });
  }

  /**
   * 处理服务端事件
   */
  _handleEvent(data, resolveStart) {
    switch (data.type) {
      case 'ready':
        this._ready = true;
        console.log('[RealtimeASR] 会话就绪，开始采集音频');
        this._startAudioCapture();
        this._setMode(this._hasWakeWord ? 'waiting' : 'listening');
        resolveStart?.();
        break;

      case 'input_audio_buffer.speech_started':
        console.log('[RealtimeASR] 检测到说话开始');
        this.onSpeechStart?.();
        break;

      case 'input_audio_buffer.speech_stopped':
        console.log('[RealtimeASR] 检测到说话结束，停止发送音频');
        this.onSpeechEnd?.();
        this._sending = false;
        break;

      case 'conversation.item.input_audio_transcription.text':
        console.log('[RealtimeASR] 实时转写:', data.text);
        break;

      case 'conversation.item.input_audio_transcription.completed':
        console.log('[RealtimeASR] 最终结果:', data.transcript);
        this._handleTranscription(data.transcript);
        break;

      case 'session.finished':
        console.log('[RealtimeASR] 会话结束');
        // 持续会话模式下，服务端会自动重新创建会话
        break;

      case 'error':
        console.error('[RealtimeASR] 服务端错误:', data.error);
        this.onError?.(data.error?.message || '识别错误');
        break;
    }
  }

  /**
   * 处理识别结果
   */
  _handleTranscription(transcript) {
    if (!transcript || !transcript.trim()) {
      // 空结果，继续等待
      this._sending = true;
      return;
    }

    const text = transcript.trim();

    // 普通模式：直接返回结果
    if (!this._hasWakeWord) {
      this.onResult?.(text);
      // 普通模式下不自动停止，由外部控制
      return;
    }

    // 唤醒词模式
    if (this._mode === 'waiting') {
      // 检查是否包含唤醒词（支持拼音模糊匹配）
      const wakeResult = this._findWakeWord(text);
      if (wakeResult) {
        console.log('[RealtimeASR] 检测到唤醒词:', this.wakeWord, '匹配:', wakeResult.matched);
        this.onWakeWord?.();

        // 提取唤醒词后面的部分作为命令
        const commandPart = text.substring(wakeResult.endIndex).trim().replace(/^[，,。.、!！?？\s]+/, '');

        // 检查停止词
        if (this._isStopWord(text)) {
          console.log('[RealtimeASR] 检测到停止词');
          this.stop();
          return;
        }

        if (commandPart) {
          // 唤醒词后面直接跟了命令
          console.log('[RealtimeASR] 唤醒词 + 命令:', commandPart);
          this._setMode('listening');
          this.onCommand?.(commandPart);
          // 处理完命令后回到等待模式
          setTimeout(() => this._setMode('waiting'), 500);
        } else {
          // 只说了唤醒词，进入聆听模式
          this._setMode('listening');
        }
      } else {
        // 没有唤醒词，检查停止词
        if (this._isStopWord(text)) {
          console.log('[RealtimeASR] 检测到停止词');
          this.stop();
          return;
        }
        console.log('[RealtimeASR] 等待唤醒词，忽略:', text);
      }
    } else if (this._mode === 'listening') {
      // 已经在聆听模式，等待命令
      // 检查停止词
      if (this._isStopWord(text)) {
        console.log('[RealtimeASR] 检测到停止词');
        this.stop();
        return;
      }

      console.log('[RealtimeASR] 识别到命令:', text);
      this.onCommand?.(text);
      // 处理完命令后回到等待模式
      setTimeout(() => this._setMode('waiting'), 500);
    }

    // 继续发送音频
    this._sending = true;
  }

  /**
   * 在文本中查找唤醒词（支持拼音模糊匹配）
   * @param {string} text - 识别到的文本
   * @returns {Object|null} - 匹配结果 { matched, endIndex } 或 null
   */
  _findWakeWord(text) {
    // 1. 精确匹配
    const exactIndex = text.indexOf(this.wakeWord);
    if (exactIndex !== -1) {
      return {
        matched: this.wakeWord,
        endIndex: exactIndex + this.wakeWord.length,
      };
    }

    // 2. 拼音匹配
    const textPinyin = this._textToPinyin(text);
    const wakePinyin = this._wakeWordPinyin;

    if (!wakePinyin) return null;

    // 检查文本拼音是否包含唤醒词拼音
    const pinyinIndex = textPinyin.indexOf(wakePinyin);
    if (pinyinIndex !== -1) {
      // 找到拼音匹配，计算对应的原文结束位置
      let charIndex = 0;
      let pinyinPos = 0;
      for (let i = 0; i < text.length; i++) {
        const charPinyin = this._textToPinyin(text[i]);
        if (pinyinPos >= pinyinIndex + wakePinyin.length) {
          return {
            matched: text.substring(pinyinIndex > 0 ? charIndex : 0, i),
            endIndex: i,
          };
        }
        pinyinPos += charPinyin.length;
        charIndex = i;
      }
      // 如果遍历完还没返回，说明匹配到末尾
      return {
        matched: text,
        endIndex: text.length,
      };
    }

    // 3. 模糊匹配（相似度 > 阈值）
    // 对文本中每个可能的子串进行匹配
    const wakeLen = this.wakeWord.length;
    const threshold = this.sensitivity / 100;

    for (let i = 0; i <= text.length - wakeLen + 2; i++) {
      for (let len = wakeLen - 1; len <= wakeLen + 2; len++) {
        if (i + len > text.length) break;
        const subText = text.substring(i, i + len);
        const subPinyin = this._textToPinyin(subText);
        const sim = this._similarity(wakePinyin, subPinyin);
        if (sim >= threshold) {
          console.log(`[RealtimeASR] 模糊匹配: "${subText}" (相似度: ${(sim * 100).toFixed(1)}%)`);
          return {
            matched: subText,
            endIndex: i + len,
          };
        }
      }
    }

    return null;
  }

  /**
   * 检查是否是停止词
   */
  _isStopWord(text) {
    return this.stopWords.some(word => text.includes(word));
  }

  /**
   * 设置模式
   */
  _setMode(mode) {
    if (this._mode !== mode) {
      this._mode = mode;
      console.log('[RealtimeASR] 模式切换:', mode);
      this.onModeChange?.(mode);
    }
  }

  /**
   * 开始采集 PCM 音频并发送到服务端
   */
  async _startAudioCapture() {
    this._sending = true;
    this.audioContext = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 16000 });
    const source = this.audioContext.createMediaStreamSource(this.stream);

    const processor = this.audioContext.createScriptProcessor(4096, 1, 1);

    processor.onaudioprocess = (e) => {
      if (!this.isRunning || !this._ready || !this._sending) return;

      const inputData = e.inputBuffer.getChannelData(0);

      // Float32 → Int16 PCM
      const pcm16 = new Int16Array(inputData.length);
      for (let i = 0; i < inputData.length; i++) {
        const s = Math.max(-1, Math.min(1, inputData[i]));
        pcm16[i] = s < 0 ? s * 0x8000 : s * 0x7FFF;
      }

      // Int16 → base64
      const bytes = new Uint8Array(pcm16.buffer);
      let binary = '';
      for (let i = 0; i < bytes.length; i++) {
        binary += String.fromCharCode(bytes[i]);
      }
      const base64 = btoa(binary);

      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify({ type: 'audio', audio: base64 }));
      }
    };

    source.connect(processor);
    processor.connect(this.audioContext.destination);
    this.workletNode = processor;
  }

  /**
   * 停止识别
   */
  stop() {
    if (!this.isRunning) return;
    this.isRunning = false;

    if (this.ws) {
      if (this.ws.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify({ type: 'finish' }));
      }
      // 关闭 WebSocket 触发 onClose 回调
      this.ws.close();
      this.ws = null;
    }

    this._cleanup();
  }

  /**
   * 更新唤醒词
   */
  setWakeWord(wakeWord) {
    this.wakeWord = wakeWord;
    this._hasWakeWord = !!wakeWord;
    if (!wakeWord && this._mode === 'waiting') {
      this._setMode('listening');
    }
  }

  /**
   * 更新停止词
   */
  setStopWords(stopWords) {
    this.stopWords = stopWords || [];
  }

  _cleanup() {
    if (this.workletNode) {
      this.workletNode.disconnect();
      this.workletNode = null;
    }
    if (this.audioContext) {
      this.audioContext.close().catch(() => {});
      this.audioContext = null;
    }
    if (this.stream) {
      this.stream.getTracks().forEach(t => t.stop());
      this.stream = null;
    }
    this._ready = false;
    this._mode = 'waiting';
  }
}
