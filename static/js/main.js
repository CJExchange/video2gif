document.addEventListener('DOMContentLoaded', () => {
    // =================================================
    // 1. DOM 元素获取
    // =================================================
    const resetBtn = document.getElementById('reset-btn');
    const uploadBox = document.getElementById('upload-box');
    const videoInput = document.getElementById('video-input');
    const browseBtn = document.getElementById('browse-btn');
    const editorPanel = document.getElementById('editor-panel');
    const loading = document.getElementById('loading');
    const loadingText = document.getElementById('loading-text');

    // 视频和裁剪
    const videoWrapper = document.getElementById('video-wrapper');
    const videoPreview = document.getElementById('video-preview');
    const cropBox = document.getElementById('crop-box');

    // 结果
    const resultBox = document.getElementById('result-box');
    const resultGif = document.getElementById('result-gif');
    const downloadLink = document.getElementById('download-link');

    // 控制器
    const startTimeSlider = document.getElementById('start-time-slider');
    const endTimeSlider = document.getElementById('end-time-slider');
    const startTimeDisplay = document.getElementById('start-time-display');
    const endTimeDisplay = document.getElementById('end-time-display');
    const cropW = document.getElementById('crop-w');
    const cropH = document.getElementById('crop-h');
    const cropX = document.getElementById('crop-x');
    const cropY = document.getElementById('crop-y');
    const scaleW = document.getElementById('scale-w');
    const fps = document.getElementById('fps');
    const convertBtn = document.getElementById('convert-btn');
    const toggleCropBox = document.getElementById('toggle-crop-box');

    // Gifsicle 压缩相关的元素
    const enableCompression = document.getElementById('enable-compression');
    const compressionOptions = document.getElementById('compression-options');
    const compressionLevel = document.getElementById('compression-level');
    const compressionLevelDisplay = document.getElementById('compression-level-display');
    const lossyLevel = document.getElementById('lossy-level');
    const lossyLevelDisplay = document.getElementById('lossy-level-display');
    const colorsCount = document.getElementById('colors-count');


    // =================================================
    // 2. 状态变量
    // =================================================
    let uploadedFilename = '';
    let scaleFactor = 1;
    let isDragging = false, isResizing = false, currentHandle;
    let startX, startY, startLeft, startTop, startWidth, startHeight;


    // =================================================
    // 3. 函数定义
    // =================================================

    // 文件上传处理
    async function handleFileUpload(file) {
        if (!file) return;
        resetUI(); // 重置UI到初始/默认状态
        loading.style.display = 'block';
        loadingText.textContent = '视频上传中...';
        const formData = new FormData();
        formData.append('video', file);
        try {
            const response = await fetch('/upload', { method: 'POST', body: formData });
            const result = await response.json();
            if (result.success) {
                uploadedFilename = result.filename;
                setupEditorPanel(uploadedFilename);
            } else {
                alert(`上传失败: ${result.error}`);
                resetUI();
            }
        } catch (error) {
            console.error('上传错误:', error);
            alert('上传过程中发生网络错误。');
            resetUI();
        }
    }

    // 设置编辑器面板
    function setupEditorPanel(filename) {
        uploadBox.style.display = 'none';
        loading.style.display = 'none';
        editorPanel.style.display = 'block';
        videoPreview.src = `/uploads/${filename}`;

        videoPreview.addEventListener('loadeddata', () => {
            const aspectRatio = videoPreview.videoWidth / videoPreview.videoHeight;
            videoWrapper.style.paddingTop = `${(1 / aspectRatio) * 100}%`;
            scaleFactor = videoPreview.videoWidth / videoPreview.clientWidth;

            const duration = videoPreview.duration;
            startTimeSlider.max = duration;
            endTimeSlider.max = duration;
            endTimeSlider.value = Math.min(duration, 5);
            startTimeSlider.value = 0;
            updateTimeDisplays();
            initCropBox();
        }, { once: true });
    }

    // 重置整体UI
    function resetUI() {
        uploadBox.style.display = 'block';
        loading.style.display = 'none';
        editorPanel.style.display = 'none';
        resultBox.style.display = 'none';
        videoInput.value = '';

        // 恢复默认的勾选状态
        toggleCropBox.checked = true;
        enableCompression.checked = true;
        compressionOptions.style.display = 'block';
    }

    // 更新时间显示
    function updateTimeDisplays() {
        startTimeDisplay.textContent = `${parseFloat(startTimeSlider.value).toFixed(3)} s`;
        endTimeDisplay.textContent = `${parseFloat(endTimeSlider.value).toFixed(3)} s`;
    }

    // 初始化裁剪框
    function initCropBox() {
        const videoWidth = videoPreview.clientWidth;
        const videoHeight = videoPreview.clientHeight;
        const cropWidth = videoWidth * 0.6;
        const cropHeight = videoHeight * 0.6;
        const cropLeft = (videoWidth - cropWidth) / 2;
        const cropTop = (videoHeight - cropHeight) / 2;

        cropBox.style.width = `${cropWidth}px`;
        cropBox.style.height = `${cropHeight}px`;
        cropBox.style.left = `${cropLeft}px`;
        cropBox.style.top = `${cropTop}px`;

        updateCropInputsFromBox();

        cropBox.style.display = 'block';
        toggleCropBox.checked = true;

        addCropBoxListeners();
    }

    // 从裁剪框更新输入框
    function updateCropInputsFromBox() {
        cropX.value = Math.round(cropBox.offsetLeft * scaleFactor);
        cropY.value = Math.round(cropBox.offsetTop * scaleFactor);
        cropW.value = Math.round(cropBox.offsetWidth * scaleFactor);
        cropH.value = Math.round(cropBox.offsetHeight * scaleFactor);
    }

    // 从输入框更新裁剪框
    function updateCropBoxFromInputs() {
        cropBox.style.left = `${parseInt(cropX.value) / scaleFactor}px`;
        cropBox.style.top = `${parseInt(cropY.value) / scaleFactor}px`;
        cropBox.style.width = `${parseInt(cropW.value) / scaleFactor}px`;
        cropBox.style.height = `${parseInt(cropH.value) / scaleFactor}px`;
    }

    // 添加裁剪框事件监听
    function addCropBoxListeners() {
        cropBox.addEventListener('mousedown', onDragStart);
        document.querySelectorAll('.resize-handle').forEach(handle => {
            handle.addEventListener('mousedown', onResizeStart);
        });
    }

    // 拖拽与缩放相关函数
    function onDragStart(e) { if (e.target.classList.contains('resize-handle')) return; e.preventDefault(); isDragging = true; startX = e.clientX; startY = e.clientY; startLeft = cropBox.offsetLeft; startTop = cropBox.offsetTop; document.addEventListener('mousemove', onDrag); document.addEventListener('mouseup', onDragEnd); }
    function onDrag(e) { if (!isDragging) return; let dx = e.clientX - startX; let dy = e.clientY - startY; let newLeft = Math.max(0, Math.min(startLeft + dx, videoPreview.clientWidth - cropBox.offsetWidth)); let newTop = Math.max(0, Math.min(startTop + dy, videoPreview.clientHeight - cropBox.offsetHeight)); cropBox.style.left = `${newLeft}px`; cropBox.style.top = `${newTop}px`; updateCropInputsFromBox(); }
    function onDragEnd() { isDragging = false; document.removeEventListener('mousemove', onDrag); document.removeEventListener('mouseup', onDragEnd); }
    function onResizeStart(e) { e.preventDefault(); e.stopPropagation(); isResizing = true; currentHandle = e.target; startX = e.clientX; startY = e.clientY; startLeft = cropBox.offsetLeft; startTop = cropBox.offsetTop; startWidth = cropBox.offsetWidth; startHeight = cropBox.offsetHeight; document.addEventListener('mousemove', onResize); document.addEventListener('mouseup', onResizeEnd); }
    function onResize(e) { if (!isResizing) return; const dx = e.clientX - startX; const dy = e.clientY - startY; const classList = currentHandle.classList; let newWidth = startWidth, newHeight = startHeight, newLeft = startLeft, newTop = startTop; if (classList.contains('e')) newWidth = Math.min(startWidth + dx, videoPreview.clientWidth - startLeft); if (classList.contains('w')) { newWidth = startWidth - dx; newLeft = startLeft + dx; } if (classList.contains('s')) newHeight = Math.min(startHeight + dy, videoPreview.clientHeight - startTop); if (classList.contains('n')) { newHeight = startHeight - dy; newTop = startTop + dy; } if(newLeft < 0) { newWidth += newLeft; newLeft = 0; } if(newTop < 0) { newHeight += newTop; newTop = 0; } cropBox.style.width = `${Math.max(20, newWidth)}px`; cropBox.style.height = `${Math.max(20, newHeight)}px`; cropBox.style.left = `${newLeft}px`; cropBox.style.top = `${newTop}px`; updateCropInputsFromBox(); }
    function onResizeEnd() { isResizing = false; document.removeEventListener('mousemove', onResize); document.removeEventListener('mouseup', onResizeEnd); }


    // =================================================
    // 4. 事件监听器绑定
    // =================================================

    // 页面级操作
    resetBtn.addEventListener('click', resetUI);

    // 文件上传
    uploadBox.addEventListener('click', () => videoInput.click());
    videoInput.addEventListener('change', (e) => handleFileUpload(e.target.files[0]));
    uploadBox.addEventListener('dragover', (e) => { e.preventDefault(); e.stopPropagation(); uploadBox.classList.add('dragover'); });
    uploadBox.addEventListener('dragleave', (e) => { e.preventDefault(); e.stopPropagation(); uploadBox.classList.remove('dragover'); });
    uploadBox.addEventListener('drop', (e) => { e.preventDefault(); e.stopPropagation(); uploadBox.classList.remove('dragover'); handleFileUpload(e.dataTransfer.files[0]); });
    browseBtn.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); videoInput.click(); });

    // 时间滑块
    startTimeSlider.addEventListener('input', () => {
        if (parseFloat(startTimeSlider.value) >= parseFloat(endTimeSlider.value)) {
            startTimeSlider.value = parseFloat(endTimeSlider.value) - 0.001;
        }
        updateTimeDisplays();
        videoPreview.currentTime = startTimeSlider.value;
    });
    endTimeSlider.addEventListener('input', () => {
        if (parseFloat(endTimeSlider.value) <= parseFloat(startTimeSlider.value)) {
            endTimeSlider.value = parseFloat(startTimeSlider.value) + 0.001;
        }
        updateTimeDisplays();
        videoPreview.currentTime = endTimeSlider.value;
    });

    // 裁剪框
    toggleCropBox.addEventListener('change', () => {
        cropBox.style.display = toggleCropBox.checked ? 'block' : 'none';
    });
    [cropW, cropH, cropX, cropY].forEach(input => input.addEventListener('change', updateCropBoxFromInputs));

    // GIF 压缩选项
    enableCompression.addEventListener('change', () => {
        compressionOptions.style.display = enableCompression.checked ? 'block' : 'none';
    });
    compressionLevel.addEventListener('input', () => {
        compressionLevelDisplay.textContent = compressionLevel.value;
    });
    lossyLevel.addEventListener('input', () => {
        const value = lossyLevel.value;
        lossyLevelDisplay.textContent = value === '0' ? '0 (无损)' : value;
    });

    // 核心转换按钮
    convertBtn.addEventListener('click', async () => {
        editorPanel.style.display = 'none';
        loading.style.display = 'block';
        loadingText.textContent = 'GIF 转换中，请稍候...';
        convertBtn.disabled = true;

        const params = {
            filename: uploadedFilename,
            startTime: startTimeSlider.value,
            endTime: endTimeSlider.value,
            cropW: cropW.value, cropH: cropH.value, cropX: cropX.value, cropY: cropY.value,
            scale: scaleW.value, fps: fps.value,
            enableCompression: enableCompression.checked,
            compressionLevel: compressionLevel.value,
            lossyLevel: lossyLevel.value,
            colorsCount: colorsCount.value,
        };

        try {
            const response = await fetch('/convert', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(params)
            });
            const result = await response.json();
            if (result.success) {
                loading.style.display = 'none';
                resultBox.style.display = 'block';
                resultGif.src = `${result.gif_path}?t=${new Date().getTime()}`;
                downloadLink.href = result.gif_path;
                if (params.enableCompression) {
                    downloadLink.textContent = '下载压缩后的 GIF';
                } else {
                    downloadLink.textContent = '下载 GIF';
                }
            } else {
                alert(`转换失败: ${result.error}\n\n详情: ${result.details || ''}`);
                editorPanel.style.display = 'block';
            }
        } catch (error) {
            console.error('转换错误:', error);
            alert('转换过程中发生网络错误。');
            editorPanel.style.display = 'block';
        } finally {
            loading.style.display = 'none';
            convertBtn.disabled = false;
        }
    });


    // =================================================
    // 5. 设置初始UI状态
    // =================================================

    // 页面加载完成后，立即设置好默认的UI状态
    toggleCropBox.checked = true;
    enableCompression.checked = true;
    compressionOptions.style.display = 'block';
    compressionLevelDisplay.textContent = compressionLevel.value;
    lossyLevelDisplay.textContent = lossyLevel.value;
});