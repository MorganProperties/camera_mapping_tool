// Camera Mapping Tool - MapManager
// Owns the pannable/zoomable canvas and coordinate transforms

(function() {
    'use strict';

    class MapManager {
        constructor(container, canvas, image) {
            this.container = container;
            this.canvas = canvas;
            this.image = image;

            this.scale = 1;
            this.translateX = 0;
            this.translateY = 0;
            this.isPanning = false;
            this.startX = 0;
            this.startY = 0;
            this.mode = 'select';

            this.imageLoaded = false;
            this.imageWidth = 0;
            this.imageHeight = 0;

            this.onPinPlacement = null;
            this.onConnectionPointPlacement = null;
            this.onMouseMove = null;
            this.onEmptyClick = null;
            this.onBuildingPointPlacement = null;
            this.onBuildingMouseMove = null;
            this.onRectBuildingDown = null;
            this.onRectBuildingMove = null;
            this.onRectBuildingUp = null;
            this.isRectDragging = false;

            this.init();
        }

        init() {
            this.container.addEventListener('wheel', (e) => this.handleWheel(e));
            this.container.addEventListener('mousedown', (e) => this.handleMouseDown(e));
            this.container.addEventListener('mousemove', (e) => this.handleMouseMove(e));
            this.container.addEventListener('mouseup', (e) => this.handleMouseUp(e));
            this.container.addEventListener('mouseleave', (e) => this.handleMouseUp(e));
            this.container.addEventListener('click', (e) => this.handleClick(e));
            this.container.addEventListener('auxclick', (e) => {
                if (e.button === 1) e.preventDefault();
            });
        }

        loadImage(file) {
            return new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = (e) => {
                    this.image.onload = () => {
                        this.imageLoaded = true;
                        this.imageWidth = this.image.naturalWidth;
                        this.imageHeight = this.image.naturalHeight;
                        this.image.classList.add('visible');
                        document.getElementById('placeholderText').style.display = 'none';
                        this.fitImageToView();
                        resolve(e.target.result);
                    };
                    this.image.onerror = reject;
                    this.image.src = e.target.result;
                };
                reader.onerror = reject;
                reader.readAsDataURL(file);
            });
        }

        loadImageFromDataURL(dataURL) {
            return new Promise((resolve, reject) => {
                this.image.onload = () => {
                    this.imageLoaded = true;
                    this.imageWidth = this.image.naturalWidth;
                    this.imageHeight = this.image.naturalHeight;
                    this.image.classList.add('visible');
                    document.getElementById('placeholderText').style.display = 'none';
                    this.fitImageToView();
                    resolve();
                };
                this.image.onerror = reject;
                this.image.src = dataURL;
            });
        }

        fitImageToView() {
            const containerRect = this.container.getBoundingClientRect();
            const scaleX = containerRect.width / this.imageWidth;
            const scaleY = containerRect.height / this.imageHeight;
            this.scale = Math.min(scaleX, scaleY, 1) * 0.9;

            this.translateX = (containerRect.width - this.imageWidth * this.scale) / 2;
            this.translateY = (containerRect.height - this.imageHeight * this.scale) / 2;

            this.applyTransform();
        }

        applyTransform() {
            this.canvas.style.transform = `translate(${this.translateX}px, ${this.translateY}px) scale(${this.scale})`;
        }

        setMode(mode) {
            this.mode = mode;
            this.container.classList.remove('pan-mode', 'add-drop-mode', 'add-camera-mode', 'add-connection-mode', 'add-switch-mode', 'add-existing-camera-mode', 'add-nvr-mode', 'add-building-mode', 'add-building-rect-mode', 'add-access-control-mode', 'add-existing-access-control-mode', 'add-custom-mode');
            if (mode === 'pan') {
                this.container.classList.add('pan-mode');
            } else if (mode === 'add-drop') {
                this.container.classList.add('add-drop-mode');
            } else if (mode === 'add-camera') {
                this.container.classList.add('add-camera-mode');
            } else if (mode === 'add-connection') {
                this.container.classList.add('add-connection-mode');
            } else if (mode === 'add-switch') {
                this.container.classList.add('add-switch-mode');
            } else if (mode === 'add-existing-camera') {
                this.container.classList.add('add-existing-camera-mode');
            } else if (mode === 'add-nvr') {
                this.container.classList.add('add-nvr-mode');
            } else if (mode === 'add-access-control') {
                this.container.classList.add('add-access-control-mode');
            } else if (mode === 'add-existing-access-control') {
                this.container.classList.add('add-existing-access-control-mode');
            } else if (mode === 'add-custom') {
                this.container.classList.add('add-custom-mode');
            } else if (mode === 'add-building') {
                this.container.classList.add('add-building-mode');
            } else if (mode === 'add-building-rect') {
                this.container.classList.add('add-building-rect-mode');
            }
        }

        handleWheel(e) {
            if (!this.imageLoaded) return;
            e.preventDefault();

            const rect = this.container.getBoundingClientRect();
            const mouseX = e.clientX - rect.left;
            const mouseY = e.clientY - rect.top;

            const delta = e.deltaY > 0 ? 0.9 : 1.1;
            const newScale = Math.max(0.1, Math.min(5, this.scale * delta));

            const scaleRatio = newScale / this.scale;
            this.translateX = mouseX - (mouseX - this.translateX) * scaleRatio;
            this.translateY = mouseY - (mouseY - this.translateY) * scaleRatio;
            this.scale = newScale;

            this.applyTransform();
        }

        handleMouseDown(e) {
            if (e.button === 1) {
                e.preventDefault();
                this.isPanning = true;
                this.startX = e.clientX - this.translateX;
                this.startY = e.clientY - this.translateY;
                return;
            }
            if (this.mode === 'pan' && e.button === 0) {
                this.isPanning = true;
                this.startX = e.clientX - this.translateX;
                this.startY = e.clientY - this.translateY;
            } else if (this.mode === 'add-building-rect' && e.button === 0) {
                if (!this.imageLoaded) return;
                const coords = this.screenToImageCoords(e.clientX, e.clientY);
                if (coords.x < 0 || coords.x > this.imageWidth || coords.y < 0 || coords.y > this.imageHeight) return;
                this.isRectDragging = true;
                if (this.onRectBuildingDown) this.onRectBuildingDown(coords.x, coords.y);
            }
        }

        handleMouseMove(e) {
            if (this.isPanning) {
                this.translateX = e.clientX - this.startX;
                this.translateY = e.clientY - this.startY;
                this.applyTransform();
            }

            if (this.mode === 'add-connection' && this.onMouseMove) {
                const coords = this.screenToImageCoords(e.clientX, e.clientY);
                this.onMouseMove(coords.x, coords.y);
            }

            if (this.mode === 'add-building' && this.onBuildingMouseMove) {
                const coords = this.screenToImageCoords(e.clientX, e.clientY);
                this.onBuildingMouseMove(coords.x, coords.y);
            }

            if (this.mode === 'add-building-rect' && this.isRectDragging && this.onRectBuildingMove) {
                const coords = this.screenToImageCoords(e.clientX, e.clientY);
                this.onRectBuildingMove(coords.x, coords.y);
            }
        }

        handleMouseUp(e) {
            this.isPanning = false;
            if (this.isRectDragging) {
                this.isRectDragging = false;
                const coords = this.screenToImageCoords(e.clientX, e.clientY);
                if (this.onRectBuildingUp) this.onRectBuildingUp(coords.x, coords.y);
            }
        }

        handleClick(e) {
            if (!this.imageLoaded) return;
            if (this.isPanning) return;

            const coords = this.screenToImageCoords(e.clientX, e.clientY);

            // Check if click is within image bounds
            if (coords.x < 0 || coords.x > this.imageWidth ||
                coords.y < 0 || coords.y > this.imageHeight) {
                return;
            }

            const pinModeMap = {
                'add-drop': 'drop', 'add-camera': 'camera',
                'add-switch': 'switch', 'add-existing-camera': 'existing-camera',
                'add-nvr': 'nvr', 'add-access-control': 'access-control',
                'add-existing-access-control': 'existing-access-control',
                'add-custom': 'custom'
            };
            if (pinModeMap[this.mode]) {
                if (this.onPinPlacement) {
                    this.onPinPlacement(pinModeMap[this.mode], coords.x, coords.y);
                }
            } else if (this.mode === 'add-connection') {
                if (this.onConnectionPointPlacement) {
                    this.onConnectionPointPlacement(coords.x, coords.y);
                }
            } else if (this.mode === 'add-building') {
                if (this.onBuildingPointPlacement) {
                    this.onBuildingPointPlacement(coords.x, coords.y);
                }
            } else if (this.mode === 'select') {
                if (this.onEmptyClick) this.onEmptyClick();
            }
        }

        screenToImageCoords(screenX, screenY) {
            const rect = this.container.getBoundingClientRect();
            const x = (screenX - rect.left - this.translateX) / this.scale;
            const y = (screenY - rect.top - this.translateY) / this.scale;
            return { x, y };
        }

        getState() {
            return {
                scale: this.scale,
                translateX: this.translateX,
                translateY: this.translateY
            };
        }

        setState(state) {
            this.scale = state.scale;
            this.translateX = state.translateX;
            this.translateY = state.translateY;
            this.applyTransform();
        }

        reset() {
            this.imageLoaded = false;
            this.image.classList.remove('visible');
            this.image.src = '';
            document.getElementById('placeholderText').style.display = 'block';
            this.scale = 1;
            this.translateX = 0;
            this.translateY = 0;
            this.applyTransform();
        }
    }

    window.CMT.MapManager = MapManager;
})();
