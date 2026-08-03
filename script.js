const video = document.getElementById("camera");
const overlay = document.getElementById("overlay");
const audio = document.getElementById("bgVoice");
const permission = document.getElementById("permission");

let humanDetected = false;

/* Small helper: show a button to enable audio if autoplay is blocked */
function showEnableAudioButton() {
  if (document.getElementById('enableAudioBtn')) return;
  const btn = document.createElement('button');
  btn.id = 'enableAudioBtn';
  btn.textContent = 'Enable audio';
  Object.assign(btn.style, {
    position: 'fixed',
    bottom: '20px',
    right: '20px',
    padding: '10px 16px',
    fontSize: '16px',
    zIndex: 10000,
  });
  btn.onclick = async () => {
    try {
      audio.muted = false;
      await audio.play();
      btn.remove();
    } catch (e) {
      console.warn('User action failed to play audio:', e);
    }
  };
  document.body.appendChild(btn);
}

/* Request camera access */
navigator.mediaDevices.getUserMedia({ video: true })
  .then(stream => {
    console.log('Camera stream obtained');
    video.srcObject = stream;
    permission.style.display = "none";
  })
  .catch(err => {
    console.warn('Camera access denied or error:', err);
    permission.style.display = "block";
  });

/* Face detection setup */
let faceDetection;
try {
  faceDetection = new FaceDetection.FaceDetection({
    locateFile: file =>
      `https://cdn.jsdelivr.net/npm/@mediapipe/face_detection/${file}`
  });
} catch (e) {
  console.error('Failed to create FaceDetection:', e);
}

if (faceDetection) {
  faceDetection.setOptions({
    model: "short",
    minDetectionConfidence: 0.7
  });

  /* Detection results */
  faceDetection.onResults(results => {
    try {
      console.debug('FaceDetection results object:', results);
      const count = results.detections ? results.detections.length : 0;
      console.log('Detection results, count=', count);

      if (count > 0) {
        if (!humanDetected) {
          humanDetected = true;

          // Show eye + blink
          overlay.style.display = "block";

          // Try play background audio; handle autoplay block
          // Prefer to attempt play unmuted if possible, but handle rejection
          audio.muted = false;
          audio.play().then(() => {
            console.log('Audio playing');
          }).catch(err => {
            console.warn('Autoplay blocked or not allowed yet:', err);
            // Show manual enable button and also attach a one-time user-interaction
            showEnableAudioButton();
          });
        }
      } else {
        if (humanDetected) {
          humanDetected = false;

          // Hide everything
          overlay.style.display = "none";

          // Stop audio
          try {
            audio.pause();
            audio.currentTime = 0;
          } catch (e) {
            console.warn('Error stopping audio:', e);
          }
        }
      }
    } catch (e) {
      console.error('Error processing results:', e);
    }
  });

  /* Start camera processing */
  const camera = new Camera(video, {
    onFrame: async () => {
      await faceDetection.send({ image: video });
    },
    width: 640,
    height: 480
  });

  camera.start();
} else {
  console.error('FaceDetection not available; check imports.');
}

// Helper: try to unmute/play audio on first user gesture
function tryPlayOnUserGesture() {
  function handler() {
    audio.play().then(() => {
      audio.muted = false;
      console.log('Audio unlocked by user gesture');
      const btn = document.getElementById('enableAudioBtn');
      if (btn) btn.remove();
    }).catch(err => {
      console.warn('User gesture failed to play audio:', err);
    });
    window.removeEventListener('click', handler);
    window.removeEventListener('keydown', handler);
  }
  window.addEventListener('click', handler, { once: true });
  window.addEventListener('keydown', handler, { once: true });
}

// Attach the user-gesture unlock helper so a single click anywhere can enable audio
tryPlayOnUserGesture();

// Expose quick test helpers for console debugging
window.testShowOverlay = function() { overlay.style.display = 'block'; };
window.testHideOverlay = function() { overlay.style.display = 'none'; };
window.testPlayAudio = function() { audio.play().then(() => console.log('play ok')).catch(e => console.warn('play failed', e)); };
window.dumpLatestDetection = function() { console.log('humanDetected=', humanDetected); };
