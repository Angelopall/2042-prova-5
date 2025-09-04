document.addEventListener('DOMContentLoaded', function() {
  const actionButton = document.getElementById('action-button');
  var videoElement;
  const notification = document.getElementById('notification');
  const aScene = document.querySelector('a-scene');
  let pressTimer;

  // Create the final canvas
  const finalCanvas = document.createElement('canvas');
  const ctx = finalCanvas.getContext('2d');

  let mediaRecorder;
  let recordedChunks = [];
  let isRecording = false;

  window.onerror = function(message, source, lineno, colno, error) {
    notification.style.display = 'block';
    notification.textContent = `Ошибка: ${message} (${lineno}:${colno})`;
  };

  // Function to find the video element created by MindAR
  function findVideoEl() {
    return document.querySelector('video');
  }

  const createCanvasWithScreenshot = async (aframeCanvas) => {
    let screenshotCanvas = document.querySelector('#screenshotCanvas');
    if (!screenshotCanvas) {
      screenshotCanvas = document.createElement('canvas');
      screenshotCanvas.id = 'screenshotCanvas';
      screenshotCanvas.hidden = true;
      document.body.appendChild(screenshotCanvas);
    }
    screenshotCanvas.width = aframeCanvas.width;
    screenshotCanvas.height = aframeCanvas.height;
    const ctxScreenshot = screenshotCanvas.getContext('2d');

    // Draw image from A-Frame canvas to screenshot canvas
    ctxScreenshot.drawImage(aframeCanvas, 0, 0);
    return screenshotCanvas;
  };

  actionButton.addEventListener('touchstart', () => {
    pressTimer = setTimeout(() => {
      startRecording();
    }, 500);
  });

  actionButton.addEventListener('touchend', () => {
    clearTimeout(pressTimer);
    if (!isRecording) {
      screenshot();
    } else {
      stopRecording();
    }
  });

  actionButton.addEventListener('mousedown', () => {
    pressTimer = setTimeout(() => {
      startRecording();
    }, 500);
  });

  actionButton.addEventListener('mouseup', () => {
    clearTimeout(pressTimer);
    if (!isRecording) {
      screenshot();
    } else {
      stopRecording();
    }
  });

  function stopRecording() {
    if (mediaRecorder && isRecording) {
      mediaRecorder.stop();
      isRecording = false;
      actionButton.classList.remove('recording');
    }
  }

  function drawFrame() {
    ctx.drawImage(videoElement, 0, 0, finalCanvas.width, finalCanvas.height);
    ctx.drawImage(aScene.canvas, 0, 0, finalCanvas.width, finalCanvas.height);
    requestAnimationFrame(drawFrame);
  }

  async function startRecording() {
    try {
      videoElement = findVideoEl();
      if (!videoElement) throw new Error('AR video stream not found.');
  
      finalCanvas.width = videoElement.videoWidth;
      finalCanvas.height = videoElement.videoHeight;
  
      const stream = finalCanvas.captureStream();
      mediaRecorder = new MediaRecorder(stream);
      recordedChunks = [];
  
      mediaRecorder.ondataavailable = event => {
        if (event.data.size > 0) recordedChunks.push(event.data);
      };
  
      mediaRecorder.onstop = () => {
        const blob = new Blob(recordedChunks, { type: 'video/mp4' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `ar-video-${Date.now()}.mp4`;
        link.click();
        URL.revokeObjectURL(url);
        actionButton.classList.remove('recording');
      };
  
      drawFrame();
      mediaRecorder.start();
      isRecording = true;
      actionButton.classList.add('recording');
    } catch (error) {
      showNotification(`Error: ${error.message}`);
    }
  }

  function showNotification(message) {
    notification.textContent = message;
    notification.style.display = 'block';
    setTimeout(() => {
      notification.style.display = 'none';
    }, 3000);
  }

  function switchToPhotoMode() {
    stopRecording();
  }
  
  async function screenshot() {
    switchToPhotoMode();
    try {    
      // Find the MindAR video element
      videoElement = findVideoEl();
      if (!videoElement) {
        console.error('Failed to find video element');
        alert('Failed to find camera video stream.');
        return;
      }
      
      // Render one frame of the A-Frame scene
      aScene.render(AFRAME.scenes[0].object3D, AFRAME.scenes[0].camera);
      const screenshotCanvas = await createCanvasWithScreenshot(aScene.canvas);

      // ✅ Use native camera resolution for final image
      const videoWidth = videoElement.videoWidth;
      const videoHeight = videoElement.videoHeight;
      finalCanvas.width = videoWidth;
      finalCanvas.height = videoHeight;

      // 1. Draw video frame at full resolution
      ctx.drawImage(videoElement, 0, 0, finalCanvas.width, finalCanvas.height);

      // 2. Overlay A-Frame render, scaled to match camera pixels
      ctx.drawImage(
        screenshotCanvas,
        0, 0, screenshotCanvas.width, screenshotCanvas.height,
        0, 0, finalCanvas.width, finalCanvas.height
      );
      
      // Create a filename with date and time
      const date = new Date();
      const fileName = `ar-screenshot-${date.getFullYear()}-${date.getMonth()+1}-${date.getDate()}_${date.getHours()}-${date.getMinutes()}-${date.getSeconds()}.png`;
      
      // Save the image
      try {
        finalCanvas.toBlob(function(blob) {
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          link.download = fileName;
          link.click();
          URL.revokeObjectURL(url);
        }, 'image/png');
      } catch (e) {
        const dataURL = finalCanvas.toDataURL('image/png');
        const link = document.createElement('a');
        link.href = dataURL;
        link.download = fileName;
        link.click();
      }
    } catch (e) {
      console.error('Screenshot creation error:', e);
      showNotification('Error creating screenshot: ' + e.message);
    }
  }
});
