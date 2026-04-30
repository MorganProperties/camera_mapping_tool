// Camera Mapping Tool - PinManager
// Manages all pin types: drops, cameras, switches, NVRs, access control

(function() {
    'use strict';

    const CMT = window.CMT;

    class PinManager {
        constructor(pinsLayer, mapManager) {
            this.pinsLayer = pinsLayer;
            this.mapManager = mapManager;
            this.pins = [];
            this.selectedPin = null;
            this.dropCounter = 0;
            this.cameraCounter = 0;
            this.switchCounter = 0;
            this.existingCameraCounter = 0;
            this.nvrCounter = 0;
            this.accessControlCounter = 0;
            this.existingAccessControlCounter = 0;
            this.customCounter = 0;

            this.onPinSelect = null;
            this.onPinsChange = null;
            this.onPinDeleteRequest = null;

            this.dragState = {
                isDragging: false,
                pin: null,
                startX: 0,
                startY: 0,
                pinStartX: 0,
                pinStartY: 0
            };

            this.init();
        }

        init() {
            document.addEventListener('mousemove', (e) => this.handleDragMove(e));
            document.addEventListener('mouseup', (e) => this.handleDragEnd(e));
        }

        createPin(type, x, y, data = {}) {
            const id = `${type}-${Date.now()}`;
            let name;

            if (type === 'drop') {
                this.dropCounter++;
                name = data.name || `Drop-${this.dropCounter}`;
            } else if (type === 'camera') {
                this.cameraCounter++;
                name = data.name || `Camera-${this.cameraCounter}`;
            } else if (type === 'existing-camera') {
                this.existingCameraCounter++;
                name = data.name || `ExCam-${this.existingCameraCounter}`;
            } else if (type === 'switch') {
                this.switchCounter++;
                name = data.name || `Switch-${this.switchCounter}`;
            } else if (type === 'nvr') {
                this.nvrCounter++;
                name = data.name || `NVR-${this.nvrCounter}`;
            } else if (type === 'access-control') {
                this.accessControlCounter++;
                name = data.name || `AC-${this.accessControlCounter}`;
            } else if (type === 'existing-access-control') {
                this.existingAccessControlCounter++;
                name = data.name || `ExAC-${this.existingAccessControlCounter}`;
            } else if (type === 'custom') {
                this.customCounter++;
                name = data.name || `Custom-${this.customCounter}`;
            }

            const defaultPrice = type === 'existing-camera' ? 0
                : type === 'existing-access-control' ? 0
                : type === 'switch' ? CMT.DEFAULT_SWITCH_PRICE
                : type === 'nvr' ? CMT.DEFAULT_NVR_PRICE
                : type === 'access-control' ? CMT.DEFAULT_ACCESS_CONTROL_PRICE
                : type === 'custom' ? 0
                : CMT.DEFAULT_CAMERA_PRICE;

            const pin = {
                id,
                type,
                x,
                y,
                name,
                price: data.price !== undefined ? data.price : defaultPrice,
                model: data.model || '',
                installCost: data.installCost || 0,
                linkedDrop: data.linkedDrop || '',
                pinScale: data.pinScale !== undefined ? data.pinScale : CMT.defaultPinScale,
                phase: data.phase || null,
                // FOV properties for cameras
                fovAngle: data.fovAngle || 0,
                fovSpread: data.fovSpread || 60,
                fovRange: data.fovRange || 100,
                // Custom-pin properties
                color: data.color || '#38bdf8',
                width: data.width || 60,
                height: data.height || 40,
                rotation: data.rotation || 0
            };

            this.pins.push(pin);
            this.renderPin(pin);
            this.notifyChange();

            return pin;
        }

        renderPin(pin) {
            const element = document.createElement('div');
            const isCamera = CMT.isCameraType(pin.type);
            const isAC = CMT.isAccessControlType(pin.type);
            const isCustom = pin.type === 'custom';
            if (isCamera) {
                element.className = 'pin camera-pin';
                if (pin.type === 'existing-camera') element.classList.add('existing-camera-pin');
            } else if (pin.type === 'switch') {
                element.className = 'pin switch-pin';
            } else if (pin.type === 'nvr') {
                element.className = 'pin nvr-pin';
            } else if (isAC) {
                element.className = 'pin access-control-pin';
                if (pin.type === 'existing-access-control') element.classList.add('existing-access-control-pin');
            } else if (isCustom) {
                element.className = 'pin custom-pin';
            } else {
                element.className = 'pin';
            }
            element.dataset.id = pin.id;
            if (pin.phase) element.dataset.phase = pin.phase;
            element.style.left = `${pin.x}px`;
            element.style.top = `${pin.y}px`;
            element.style.setProperty('--pin-scale', pin.pinScale || 1);

            if (isCustom) {
                element.style.width = `${pin.width}px`;
                element.style.height = `${pin.height}px`;

                const rect = document.createElement('div');
                rect.className = 'custom-pin-rect';
                rect.style.backgroundColor = pin.color;
                rect.style.transform = `rotate(${pin.rotation || 0}deg)`;

                const text = document.createElement('span');
                text.className = 'custom-pin-text';
                text.textContent = pin.name;
                rect.appendChild(text);

                element.appendChild(rect);
            } else {
                // Add FOV cone for cameras
                if (isCamera) {
                    const fovCone = this.createFovCone(pin);
                    element.appendChild(fovCone);
                }

                const icon = this.createPinIcon(pin.type, pin.model);
                element.appendChild(icon);

                // Apply rotation to camera icon based on fovAngle
                if (isCamera && !pin.model) {
                    icon.style.transform = `rotate(${pin.fovAngle - 90}deg)`;
                }

                const label = document.createElement('div');
                label.className = 'pin-label';
                label.textContent = pin.name;
                element.appendChild(label);
            }

            element.addEventListener('mousedown', (e) => this.handlePinMouseDown(e, pin));
            element.addEventListener('click', (e) => {
                e.stopPropagation();
                this.selectPin(pin.id);
            });

            const bounds = document.createElement('div');
            bounds.className = 'pin-bounds';
            element.appendChild(bounds);

            if (isCustom) {
                const resizeHandle = document.createElement('div');
                resizeHandle.className = 'pin-resize-handle custom-resize-handle';
                resizeHandle.addEventListener('mousedown', (e) => this.handleCustomResizeDragStart(e, pin));
                element.appendChild(resizeHandle);

                const rotateHandle = document.createElement('div');
                rotateHandle.className = 'custom-rotate-handle';
                rotateHandle.addEventListener('mousedown', (e) => this.handleCustomRotateDragStart(e, pin));
                element.appendChild(rotateHandle);
            } else {
                const resizeHandle = document.createElement('div');
                resizeHandle.className = 'pin-resize-handle';
                resizeHandle.addEventListener('mousedown', (e) => this.handleResizeDragStart(e, pin));
                element.appendChild(resizeHandle);
            }

            this.pinsLayer.appendChild(element);
        }

        handleCustomResizeDragStart(e, pin) {
            e.preventDefault();
            e.stopPropagation();

            const element = this.getPinElement(pin.id);
            if (!element) return;

            element.classList.add('resizing');

            const startX = e.clientX;
            const startY = e.clientY;
            const startW = pin.width;
            const startH = pin.height;
            const mapScale = this.mapManager.scale;

            const onMove = (moveEvent) => {
                const dx = (moveEvent.clientX - startX) / mapScale;
                const dy = (moveEvent.clientY - startY) / mapScale;
                pin.width = Math.max(10, Math.round((startW + dx * 2)));
                pin.height = Math.max(10, Math.round((startH + dy * 2)));
                element.style.width = `${pin.width}px`;
                element.style.height = `${pin.height}px`;

                if (this.selectedPin && this.selectedPin.id === pin.id) {
                    const wInput = document.getElementById('customWidth');
                    const hInput = document.getElementById('customHeight');
                    if (wInput) wInput.value = pin.width;
                    if (hInput) hInput.value = pin.height;
                }
            };

            const onUp = () => {
                element.classList.remove('resizing');
                document.removeEventListener('mousemove', onMove);
                document.removeEventListener('mouseup', onUp);
                this.notifyChange();
            };

            document.addEventListener('mousemove', onMove);
            document.addEventListener('mouseup', onUp);
        }

        createFovCone(pin) {
            const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
            svg.setAttribute('class', 'fov-cone');
            svg.style.overflow = 'visible';
            svg.style.position = 'absolute';
            svg.style.left = '50%';
            svg.style.top = '50%';
            svg.style.width = '1px';
            svg.style.height = '1px';
            svg.style.pointerEvents = 'none';

            this.updateFovConeShape(svg, pin);

            return svg;
        }

        updateFovConeShape(svg, pin) {
            const range = pin.fovRange;
            const spreadRad = (pin.fovSpread / 2) * Math.PI / 180;
            const angleRad = (pin.fovAngle - 90) * Math.PI / 180; // -90 so 0 degrees points up

            // Lens origin offset: camera body front at x=18 of 24-unit viewBox in 28px pin
            // Offset from center along FOV direction = (18-12)/24 * 28 = 7 image-pixels
            const lensOffset = 7;
            const ox = lensOffset * Math.cos(angleRad);
            const oy = lensOffset * Math.sin(angleRad);

            // Calculate cone points (offset from lens position)
            const leftAngle = angleRad - spreadRad;
            const rightAngle = angleRad + spreadRad;

            const x1 = Math.cos(leftAngle) * range + ox;
            const y1 = Math.sin(leftAngle) * range + oy;
            const x2 = Math.cos(rightAngle) * range + ox;
            const y2 = Math.sin(rightAngle) * range + oy;

            // Calculate spread handle positions (at 70% of range on the edges)
            const spreadHandleRange = range * 0.7;
            const leftHandleX = Math.cos(leftAngle) * spreadHandleRange + ox;
            const leftHandleY = Math.sin(leftAngle) * spreadHandleRange + oy;
            const rightHandleX = Math.cos(rightAngle) * spreadHandleRange + ox;
            const rightHandleY = Math.sin(rightAngle) * spreadHandleRange + oy;

            // Create arc for the cone edge
            const largeArc = pin.fovSpread > 180 ? 1 : 0;

            // Store reference to this for event handlers
            const pinManager = this;

            svg.innerHTML = `
                <path class="fov-cone-shape" d="M ${ox} ${oy} L ${x1} ${y1} A ${range} ${range} 0 ${largeArc} 1 ${x2} ${y2} Z"/>
                <circle class="fov-handle fov-range-handle" cx="${Math.cos(angleRad) * range + ox}" cy="${Math.sin(angleRad) * range + oy}" r="8" data-pin-id="${pin.id}" data-handle="range"/>
                <circle class="fov-handle fov-spread-handle" cx="${leftHandleX}" cy="${leftHandleY}" r="6" data-pin-id="${pin.id}" data-handle="spread-left"/>
                <circle class="fov-handle fov-spread-handle" cx="${rightHandleX}" cy="${rightHandleY}" r="6" data-pin-id="${pin.id}" data-handle="spread-right"/>
            `;

            // Add drag handlers - need to re-add because innerHTML clears them
            const rangeHandle = svg.querySelector('.fov-range-handle');
            if (rangeHandle) {
                rangeHandle.addEventListener('mousedown', (e) => pinManager.handleFovDragStart(e, pin, 'range'));
            }

            const spreadHandles = svg.querySelectorAll('.fov-spread-handle');
            spreadHandles.forEach(handle => {
                handle.addEventListener('mousedown', (e) => pinManager.handleFovDragStart(e, pin, 'spread'));
            });
        }

        handleFovDragStart(e, pin, handleType = 'range') {
            e.preventDefault();
            e.stopPropagation();

            const handle = e.target;
            handle.classList.add('dragging');

            const pinElement = this.getPinElement(pin.id);
            if (!pinElement) return;

            const onMove = (moveEvent) => {
                const rect = pinElement.getBoundingClientRect();
                const centerX = rect.left + rect.width / 2;
                const centerY = rect.top + rect.height / 2;

                // Calculate angle and distance from center to mouse
                const dx = moveEvent.clientX - centerX;
                const dy = moveEvent.clientY - centerY;
                const distance = Math.sqrt(dx * dx + dy * dy) / (this.mapManager.scale * (pin.pinScale || 1));
                let angle = Math.atan2(dy, dx) * 180 / Math.PI + 90; // +90 to make 0 point up

                // Normalize to 0-360
                if (angle < 0) angle += 360;

                if (handleType === 'range') {
                    // Update both angle and range
                    pin.fovAngle = Math.round(angle);
                    pin.fovRange = Math.round(Math.max(20, Math.min(500, distance)));

                    // Only rotate SVG icons, not product images
                    const icon = pinElement.querySelector('.pin-icon:not(.pin-icon-img)');
                    if (icon) {
                        icon.style.transform = `rotate(${pin.fovAngle - 90}deg)`;
                    }

                    // Update properties panel
                    if (this.selectedPin && this.selectedPin.id === pin.id) {
                        const angleInput = document.getElementById('fovAngle');
                        const rangeInput = document.getElementById('fovRange');
                        if (angleInput) angleInput.value = pin.fovAngle;
                        if (rangeInput) rangeInput.value = pin.fovRange;
                    }
                } else if (handleType === 'spread') {
                    // Calculate angle difference from current fov angle to mouse position
                    const currentAngleRad = (pin.fovAngle - 90) * Math.PI / 180;
                    const mouseAngleRad = Math.atan2(dy, dx);

                    // Calculate the angular difference
                    let angleDiff = Math.abs(mouseAngleRad - currentAngleRad) * 180 / Math.PI;

                    // Normalize the difference
                    if (angleDiff > 180) angleDiff = 360 - angleDiff;

                    // Double it to get the full spread (since we're measuring from center to edge)
                    const newSpread = Math.round(Math.max(10, Math.min(180, angleDiff * 2)));
                    pin.fovSpread = newSpread;

                    // Update properties panel
                    if (this.selectedPin && this.selectedPin.id === pin.id) {
                        const spreadInput = document.getElementById('fovSpread');
                        if (spreadInput) spreadInput.value = pin.fovSpread;
                    }
                }

                // Update the cone visual
                const svg = pinElement.querySelector('.fov-cone');
                if (svg) {
                    this.updateFovConeShape(svg, pin);
                }
            };

            const onUp = () => {
                handle.classList.remove('dragging');
                document.removeEventListener('mousemove', onMove);
                document.removeEventListener('mouseup', onUp);
                this.notifyChange();
            };

            document.addEventListener('mousemove', onMove);
            document.addEventListener('mouseup', onUp);
        }

        updatePinFov(pin) {
            const element = this.getPinElement(pin.id);
            if (!element) return;

            const svg = element.querySelector('.fov-cone');
            if (svg) {
                this.updateFovConeShape(svg, pin);
            }

            // Only rotate SVG icons, not product images
            const icon = element.querySelector('.pin-icon:not(.pin-icon-img)');
            if (icon) {
                icon.style.transform = `rotate(${pin.fovAngle - 90}deg)`;
            }
        }

        handleResizeDragStart(e, pin) {
            e.preventDefault();
            e.stopPropagation();

            const element = this.getPinElement(pin.id);
            if (!element) return;

            element.classList.add('resizing');

            const rect = element.getBoundingClientRect();
            const centerX = rect.left + rect.width / 2;
            const centerY = rect.top + rect.height / 2;

            const startDist = Math.sqrt(
                Math.pow(e.clientX - centerX, 2) +
                Math.pow(e.clientY - centerY, 2)
            );
            if (startDist < 1) return;
            const startScale = pin.pinScale || 1;

            const onMove = (moveEvent) => {
                const currentDist = Math.sqrt(
                    Math.pow(moveEvent.clientX - centerX, 2) +
                    Math.pow(moveEvent.clientY - centerY, 2)
                );
                const ratio = currentDist / startDist;
                pin.pinScale = Math.max(0.3, Math.min(5, Math.round(startScale * ratio * 100) / 100));
                element.style.setProperty('--pin-scale', pin.pinScale);
                CMT.defaultPinScale = pin.pinScale;
            };

            const onUp = () => {
                element.classList.remove('resizing');
                document.removeEventListener('mousemove', onMove);
                document.removeEventListener('mouseup', onUp);
                this.notifyChange();
            };

            document.addEventListener('mousemove', onMove);
            document.addEventListener('mouseup', onUp);
        }

        handleCustomRotateDragStart(e, pin) {
            e.preventDefault();
            e.stopPropagation();

            const element = this.getPinElement(pin.id);
            if (!element) return;

            const rect = element.getBoundingClientRect();
            const cx = rect.left + rect.width / 2;
            const cy = rect.top + rect.height / 2;
            const rectInner = element.querySelector('.custom-pin-rect');

            const onMove = (moveEvent) => {
                const dx = moveEvent.clientX - cx;
                const dy = moveEvent.clientY - cy;
                let angle = Math.atan2(dy, dx) * 180 / Math.PI + 90;
                if (angle < 0) angle += 360;
                pin.rotation = Math.round(angle) % 360;
                if (rectInner) rectInner.style.transform = `rotate(${pin.rotation}deg)`;

                if (this.selectedPin && this.selectedPin.id === pin.id) {
                    const rotInput = document.getElementById('customRotation');
                    if (rotInput) rotInput.value = pin.rotation;
                }
            };

            const onUp = () => {
                document.removeEventListener('mousemove', onMove);
                document.removeEventListener('mouseup', onUp);
                this.notifyChange();
            };

            document.addEventListener('mousemove', onMove);
            document.addEventListener('mouseup', onUp);
        }

        createPinIcon(type, model) {
            // If a Ubiquiti model is selected, use the product image
            if (model && type === 'camera') {
                const cam = CMT.UBIQUITI_CAMERAS.find(c => c.sku === model);
                if (cam && cam.img) {
                    const img = document.createElement('img');
                    img.className = 'pin-icon pin-icon-img';
                    img.src = `${CMT.UBIQUITI_CDN}/${cam.img}`;
                    img.alt = cam.name;
                    img.draggable = false;
                    return img;
                }
            }

            const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
            svg.setAttribute('class', 'pin-icon');

            if (type === 'drop') {
                svg.setAttribute('viewBox', '0 0 24 32');
                svg.innerHTML = `
                    <path d="M12 0C5.4 0 0 5.4 0 12c0 7.2 12 20 12 20s12-12.8 12-20c0-6.6-5.4-12-12-12z" fill="#3b82f6"/>
                    <circle cx="12" cy="12" r="6" fill="#1d4ed8"/>
                    <circle cx="12" cy="12" r="3" fill="white"/>
                `;
            } else if (type === 'existing-camera') {
                svg.setAttribute('viewBox', '0 0 24 24');
                svg.innerHTML = `
                    <rect x="2" y="6" width="16" height="12" rx="2" fill="#22c55e" stroke="#16a34a" stroke-width="1"/>
                    <path d="M18 9 L22 7 L22 17 L18 15 Z" fill="#22c55e" stroke="#16a34a" stroke-width="1"/>
                    <circle cx="9" cy="12" r="3" fill="#16a34a"/>
                    <circle cx="9" cy="12" r="1.5" fill="#86efac"/>
                `;
            } else if (type === 'switch') {
                svg.setAttribute('viewBox', '0 0 24 24');
                svg.innerHTML = `
                    <rect x="2" y="7" width="20" height="10" rx="2" fill="#8b5cf6" stroke="#6d28d9" stroke-width="1"/>
                    <circle cx="6" cy="12" r="1.5" fill="#a78bfa"/>
                    <circle cx="10" cy="12" r="1.5" fill="#a78bfa"/>
                    <circle cx="14" cy="12" r="1.5" fill="#a78bfa"/>
                    <circle cx="18" cy="12" r="1.5" fill="#a78bfa"/>
                `;
            } else if (type === 'nvr') {
                svg.setAttribute('viewBox', '0 0 24 24');
                svg.innerHTML = `
                    <rect x="3" y="4" width="18" height="16" rx="2" fill="#f59e0b" stroke="#d97706" stroke-width="1"/>
                    <rect x="6" y="7" width="12" height="3" rx="1" fill="#d97706"/>
                    <rect x="6" y="12" width="12" height="3" rx="1" fill="#d97706"/>
                    <circle cx="16" cy="18" r="1.5" fill="#fbbf24"/>
                `;
            } else if (type === 'access-control') {
                svg.setAttribute('viewBox', '0 0 24 24');
                svg.innerHTML = `
                    <rect x="3" y="2" width="18" height="20" rx="2" fill="#ef4444" stroke="#b91c1c" stroke-width="1"/>
                    <rect x="6" y="5" width="12" height="8" rx="1" fill="#b91c1c"/>
                    <circle cx="12" cy="9" r="2" fill="#fca5a5"/>
                    <rect x="11" y="15" width="2" height="4" rx="1" fill="#fca5a5"/>
                `;
            } else if (type === 'existing-access-control') {
                svg.setAttribute('viewBox', '0 0 24 24');
                svg.innerHTML = `
                    <rect x="3" y="2" width="18" height="20" rx="2" fill="#22c55e" stroke="#16a34a" stroke-width="1"/>
                    <rect x="6" y="5" width="12" height="8" rx="1" fill="#16a34a"/>
                    <circle cx="12" cy="9" r="2" fill="#86efac"/>
                    <rect x="11" y="15" width="2" height="4" rx="1" fill="#86efac"/>
                `;
            } else {
                // Camera icon
                svg.setAttribute('viewBox', '0 0 24 24');
                svg.innerHTML = `
                    <rect x="2" y="6" width="16" height="12" rx="2" fill="#ef4444" stroke="#b91c1c" stroke-width="1"/>
                    <path d="M18 9 L22 7 L22 17 L18 15 Z" fill="#ef4444" stroke="#b91c1c" stroke-width="1"/>
                    <circle cx="9" cy="12" r="3" fill="#b91c1c"/>
                    <circle cx="9" cy="12" r="1.5" fill="#fca5a5"/>
                `;
            }

            return svg;
        }

        handlePinMouseDown(e, pin) {
            if (this.mapManager.mode !== 'select') return;
            if (e.button !== 0) return;

            e.preventDefault();
            e.stopPropagation();

            this.dragState = {
                isDragging: false,
                pin: pin,
                startX: e.clientX,
                startY: e.clientY,
                pinStartX: pin.x,
                pinStartY: pin.y
            };
        }

        handleDragMove(e) {
            if (!this.dragState.pin) return;

            const dx = e.clientX - this.dragState.startX;
            const dy = e.clientY - this.dragState.startY;

            if (!this.dragState.isDragging && (Math.abs(dx) > 3 || Math.abs(dy) > 3)) {
                this.dragState.isDragging = true;
                const element = this.getPinElement(this.dragState.pin.id);
                if (element) element.classList.add('dragging');
            }

            if (this.dragState.isDragging) {
                const scale = this.mapManager.scale;
                const newX = this.dragState.pinStartX + dx / scale;
                const newY = this.dragState.pinStartY + dy / scale;

                this.dragState.pin.x = newX;
                this.dragState.pin.y = newY;

                const element = this.getPinElement(this.dragState.pin.id);
                if (element) {
                    element.style.left = `${newX}px`;
                    element.style.top = `${newY}px`;
                }
            }
        }

        handleDragEnd(e) {
            if (this.dragState.pin) {
                const element = this.getPinElement(this.dragState.pin.id);
                if (element) element.classList.remove('dragging');

                if (this.dragState.isDragging) {
                    this.notifyChange();
                }
            }

            this.dragState = {
                isDragging: false,
                pin: null,
                startX: 0,
                startY: 0,
                pinStartX: 0,
                pinStartY: 0
            };
        }

        getPinElement(id) {
            return this.pinsLayer.querySelector(`[data-id="${id}"]`);
        }

        selectPin(id) {
            console.log('selectPin called with id:', id);

            if (this.selectedPin) {
                const prevElement = this.getPinElement(this.selectedPin.id);
                if (prevElement) prevElement.classList.remove('selected');
            }

            this.selectedPin = this.pins.find(p => p.id === id) || null;
            console.log('selectedPin:', this.selectedPin);

            if (this.selectedPin) {
                const element = this.getPinElement(this.selectedPin.id);
                if (element) element.classList.add('selected');
            }

            if (this.onPinSelect) {
                console.log('Calling onPinSelect callback');
                this.onPinSelect(this.selectedPin);
            } else {
                console.log('No onPinSelect callback set!');
            }
        }

        deselectAll(silent) {
            if (this.selectedPin) {
                const element = this.getPinElement(this.selectedPin.id);
                if (element) element.classList.remove('selected');
            }
            this.selectedPin = null;

            if (!silent && this.onPinSelect) {
                this.onPinSelect(null);
            }
        }

        updatePin(id, updates) {
            const pin = this.pins.find(p => p.id === id);
            if (!pin) return;

            Object.assign(pin, updates);

            // If model changed, replace the pin icon
            if (updates.model !== undefined) {
                const element = this.getPinElement(id);
                if (element) {
                    const oldIcon = element.querySelector('.pin-icon');
                    if (oldIcon) {
                        const newIcon = this.createPinIcon(pin.type, pin.model);
                        if (!pin.model) {
                            newIcon.style.transform = `rotate(${pin.fovAngle - 90}deg)`;
                        }
                        oldIcon.replaceWith(newIcon);
                    }
                }
            }

            if (updates.name !== undefined) {
                const element = this.getPinElement(id);
                if (element) {
                    const label = element.querySelector('.pin-label');
                    if (label) label.textContent = pin.name;
                    const customText = element.querySelector('.custom-pin-text');
                    if (customText) customText.textContent = pin.name;
                }
            }

            if (updates.color !== undefined) {
                const el = this.getPinElement(id);
                if (el) {
                    const rect = el.querySelector('.custom-pin-rect');
                    if (rect) rect.style.backgroundColor = pin.color;
                }
            }

            if (updates.width !== undefined || updates.height !== undefined) {
                const el = this.getPinElement(id);
                if (el && pin.type === 'custom') {
                    el.style.width = `${pin.width}px`;
                    el.style.height = `${pin.height}px`;
                }
            }

            if (updates.rotation !== undefined) {
                const el = this.getPinElement(id);
                if (el) {
                    const rect = el.querySelector('.custom-pin-rect');
                    if (rect) rect.style.transform = `rotate(${pin.rotation || 0}deg)`;
                }
            }

            // Update phase data attribute if changed
            if (updates.phase !== undefined) {
                const phaseEl = this.getPinElement(id);
                if (phaseEl) {
                    if (pin.phase) {
                        phaseEl.dataset.phase = pin.phase;
                    } else {
                        delete phaseEl.dataset.phase;
                    }
                }
            }

            // Update pin scale CSS variable if changed
            if (updates.pinScale !== undefined) {
                const scaleEl = this.getPinElement(id);
                if (scaleEl) scaleEl.style.setProperty('--pin-scale', pin.pinScale);
            }

            // Update FOV cone if any FOV property changed
            if (updates.fovAngle !== undefined || updates.fovSpread !== undefined || updates.fovRange !== undefined) {
                this.updatePinFov(pin);
            }

            this.notifyChange();
        }

        deletePin(id) {
            const index = this.pins.findIndex(p => p.id === id);
            if (index === -1) return;

            const pin = this.pins[index];
            this.pins.splice(index, 1);

            const element = this.getPinElement(id);
            if (element) element.remove();

            if (this.selectedPin && this.selectedPin.id === id) {
                this.selectedPin = null;
                if (this.onPinSelect) {
                    this.onPinSelect(null);
                }
            }

            if (pin.type === 'drop') {
                this.pins.forEach(p => {
                    if (CMT.isCameraType(p.type) && p.linkedDrop === id) {
                        p.linkedDrop = '';
                    }
                });
            }

            this.notifyChange();
        }

        getDrops() {
            return this.pins.filter(p => p.type === 'drop');
        }

        getCameras() {
            return this.pins.filter(p => p.type === 'camera');
        }

        notifyChange() {
            if (this.onPinsChange) {
                this.onPinsChange(this.pins);
            }
        }

        getState() {
            return {
                pins: JSON.parse(JSON.stringify(this.pins)),
                dropCounter: this.dropCounter,
                cameraCounter: this.cameraCounter,
                switchCounter: this.switchCounter,
                existingCameraCounter: this.existingCameraCounter,
                nvrCounter: this.nvrCounter,
                accessControlCounter: this.accessControlCounter,
                existingAccessControlCounter: this.existingAccessControlCounter,
                customCounter: this.customCounter,
                defaultPinScale: CMT.defaultPinScale
            };
        }

        setState(state) {
            this.pinsLayer.innerHTML = '';
            this.pins = [];
            this.selectedPin = null;

            state.pins.forEach(pinData => {
                // Backward compatibility: convert old cameraType/customPrice to new price field
                if (pinData.price === undefined && pinData.type === 'camera') {
                    if (pinData.cameraType === 'custom') {
                        pinData.price = pinData.customPrice || 0;
                    } else {
                        // Default prices for old camera types
                        const oldPrices = {
                            'basic-indoor': 150,
                            'basic-outdoor': 200,
                            'ptz-indoor': 400,
                            'ptz-outdoor': 500
                        };
                        pinData.price = oldPrices[pinData.cameraType] || CMT.DEFAULT_CAMERA_PRICE;
                    }
                }
                this.pins.push(pinData);
                this.renderPin(pinData);
            });

            this.dropCounter = state.dropCounter || this.pins.filter(p => p.type === 'drop').length;
            this.cameraCounter = state.cameraCounter || this.pins.filter(p => p.type === 'camera').length;
            this.switchCounter = state.switchCounter || this.pins.filter(p => p.type === 'switch').length;
            this.existingCameraCounter = state.existingCameraCounter || this.pins.filter(p => p.type === 'existing-camera').length;
            this.nvrCounter = state.nvrCounter || this.pins.filter(p => p.type === 'nvr').length;
            this.accessControlCounter = state.accessControlCounter || this.pins.filter(p => p.type === 'access-control').length;
            this.existingAccessControlCounter = state.existingAccessControlCounter || this.pins.filter(p => p.type === 'existing-access-control').length;
            this.customCounter = state.customCounter || this.pins.filter(p => p.type === 'custom').length;

            if (state.defaultPinScale !== undefined) {
                CMT.defaultPinScale = state.defaultPinScale;
            }

            this.notifyChange();
        }

        reset() {
            this.pinsLayer.innerHTML = '';
            this.pins = [];
            this.selectedPin = null;
            this.dropCounter = 0;
            this.cameraCounter = 0;
            this.switchCounter = 0;
            this.existingCameraCounter = 0;
            this.nvrCounter = 0;
            this.accessControlCounter = 0;
            this.existingAccessControlCounter = 0;
            this.customCounter = 0;
            CMT.defaultPinScale = 1;
            this.notifyChange();
        }
    }

    window.CMT.PinManager = PinManager;
})();
