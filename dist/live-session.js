export async function connectLive({
  city,
  mode,
  language,
  signal,
  onStatus,
  onTranscript,
  onEnd,
}) {
  let socket,
    input,
    output,
    media,
    worklet,
    ready = false,
    stopped = false,
    next = 0;
  const playing = new Set();
  function interrupt() {
    for (const source of playing) source.stop();
    playing.clear();
    next = 0;
  }
  function stop() {
    if (stopped) return;
    stopped = true;
    clearTimeout(timer);
    clearTimeout(handshake);
    interrupt();
    worklet?.disconnect();
    media?.getTracks().forEach((track) => track.stop());
    if (socket && socket.readyState < WebSocket.CLOSING) socket.close();
    input?.close().catch(() => {});
    output?.close().catch(() => {});
    signal.removeEventListener("abort", stop);
  }
  const timer = setTimeout(() => {
    stop();
    onEnd("Session ended after five minutes.");
  }, 300000);
  let handshake;
  signal.addEventListener("abort", stop, { once: true });
  try {
    const res = await fetch("/api/voice", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ city, mode, language }),
      signal: AbortSignal.any([signal, AbortSignal.timeout(22000)]),
    });
    const auth = await res.json();
    if (!res.ok) throw Error(auth.error || "Voice unavailable.");
    if (stopped) return;
    if (!navigator.mediaDevices?.getUserMedia || !window.AudioContext)
      throw Error(
        "This browser cannot stream microphone audio. Type your question.",
      );
    onStatus("Allow microphone access to start talking.");
    media = await navigator.mediaDevices.getUserMedia({
      audio: { channelCount: 1, echoCancellation: true },
      video: false,
    });
    if (stopped) {
      media.getTracks().forEach((track) => track.stop());
      return;
    }
    input = new AudioContext({ sampleRate: 16000 });
    output = new AudioContext();
    await Promise.all([
      input.resume(),
      output.resume(),
      input.audioWorklet.addModule("/mic-worklet.js"),
    ]);
    if (stopped) return;
    worklet = new AudioWorkletNode(input, "hawa-mic");
    input.createMediaStreamSource(media).connect(worklet);
    const silent = input.createGain();
    silent.gain.value = 0;
    worklet.connect(silent).connect(input.destination);
    socket = new WebSocket(
      "wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained?access_token=" +
        encodeURIComponent(auth.token),
    );
    socket.binaryType = "arraybuffer";
    handshake = setTimeout(() => {
      stop();
      onEnd("Connection timed out. Try again or type.");
    }, 15000);
    socket.onopen = () =>
      socket.send(JSON.stringify({ setup: { model: "models/" + auth.model } }));
    worklet.port.onmessage = ({ data }) => {
      if (
        !ready ||
        socket.readyState !== WebSocket.OPEN ||
        socket.bufferedAmount > 65536
      )
        return;
      const bytes = btoa(String.fromCharCode(...new Uint8Array(data)));
      socket.send(
        JSON.stringify({
          realtimeInput: {
            audio: { data: bytes, mimeType: "audio/pcm;rate=16000" },
          },
        }),
      );
    };
    socket.onmessage = (event) => {
      if (stopped) return;
      try {
        const message = JSON.parse(
          typeof event.data === "string"
            ? event.data
            : new TextDecoder().decode(event.data),
        );
        if (message.setupComplete) {
          ready = true;
          clearTimeout(handshake);
          onStatus("Microphone on · Speak when ready.");
        }
        const turn = message.serverContent;
        if (!turn) return;
        if (turn.interrupted) interrupt();
        if (turn.inputTranscription?.text)
          onTranscript("You", turn.inputTranscription.text);
        if (turn.outputTranscription?.text)
          onTranscript("Hawa", turn.outputTranscription.text);
        for (const part of turn.modelTurn?.parts || []) {
          const blob = part.inlineData;
          if (!blob?.mimeType?.startsWith("audio/pcm")) continue;
          const bytes = Uint8Array.from(atob(blob.data), (c) =>
            c.charCodeAt(0),
          );
          const pcm = new DataView(bytes.buffer),
            rate = Number(/rate=(\d+)/.exec(blob.mimeType)?.[1] || 24000);
          const buffer = output.createBuffer(
              1,
              Math.floor(bytes.length / 2),
              rate,
            ),
            channel = buffer.getChannelData(0);
          for (let i = 0; i < channel.length; i++)
            channel[i] = pcm.getInt16(i * 2, true) / 32768;
          const source = output.createBufferSource();
          source.buffer = buffer;
          source.connect(output.destination);
          next = Math.max(next, output.currentTime);
          source.start(next);
          next += buffer.duration;
          playing.add(source);
          source.onended = () => playing.delete(source);
        }
      } catch {
        stop();
        onEnd("Voice response was interrupted. Please retry.");
      }
    };
    socket.onclose = () => {
      if (!stopped) {
        stop();
        onEnd("Voice connection closed. Your transcript is available below.");
      }
    };
    socket.onerror = () => {
      if (!stopped) {
        stop();
        onEnd("Could not connect to Gemini Live. You can type or retry.");
      }
    };
  } catch (err) {
    stop();
    if (!signal.aborted)
      onEnd(
        err.name === "NotAllowedError"
          ? "Microphone permission was declined. Type or retry."
          : err.message,
      );
  }
}
