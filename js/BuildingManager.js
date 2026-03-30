// Camera Mapping Tool - BuildingManager
// Manages free-form building polygons and rectangles

(function() {
    'use strict';

    class BuildingManager {
        constructor(buildingsLayer, mapManager) {
            this.buildingsLayer = buildingsLayer;
            this.mapManager = mapManager;
            this.buildings = [];
            this.selectedBuilding = null;
            this.buildingCounter = 0;

            this.pendingPoints = [];
            this.previewGroup = null;

            this.onBuildingSelect = null;
            this.onBuildingsChange = null;

            this.snapDistance = 15;

            this.init();
        }

        init() {
            this.previewGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
            this.previewGroup.classList.add('building-preview');
            this.previewGroup.style.display = 'none';
            this.buildingsLayer.appendChild(this.previewGroup);
        }

        addPoint(x, y) {
            if (this.pendingPoints.length >= 3) {
                const first = this.pendingPoints[0];
                const dist = Math.sqrt(Math.pow(first.x - x, 2) + Math.pow(first.y - y, 2));
                if (dist < this.snapDistance) {
                    return this.completeBuilding();
                }
            }

            this.pendingPoints.push({ x, y });
            this.updatePreview();
            return null;
        }

        updatePreviewLine(x, y) {
            if (this.pendingPoints.length === 0) return;
            const previewLine = this.previewGroup.querySelector('.building-preview-line');
            if (previewLine) {
                const last = this.pendingPoints[this.pendingPoints.length - 1];
                previewLine.setAttribute('x1', last.x);
                previewLine.setAttribute('y1', last.y);
                previewLine.setAttribute('x2', x);
                previewLine.setAttribute('y2', y);
            }
        }

        updatePreview() {
            this.previewGroup.style.display = 'block';
            this.previewGroup.innerHTML = '';

            for (let i = 1; i < this.pendingPoints.length; i++) {
                const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
                line.classList.add('building-line');
                line.setAttribute('x1', this.pendingPoints[i - 1].x);
                line.setAttribute('y1', this.pendingPoints[i - 1].y);
                line.setAttribute('x2', this.pendingPoints[i].x);
                line.setAttribute('y2', this.pendingPoints[i].y);
                this.previewGroup.appendChild(line);
            }

            this.pendingPoints.forEach((pt, i) => {
                const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
                circle.classList.add('building-point');
                if (i === 0) circle.classList.add('building-close-point');
                circle.setAttribute('cx', pt.x);
                circle.setAttribute('cy', pt.y);
                circle.setAttribute('r', i === 0 ? 8 : 5);
                this.previewGroup.appendChild(circle);
            });

            if (this.pendingPoints.length > 0) {
                const last = this.pendingPoints[this.pendingPoints.length - 1];
                const previewLine = document.createElementNS('http://www.w3.org/2000/svg', 'line');
                previewLine.classList.add('building-preview-line');
                previewLine.setAttribute('x1', last.x);
                previewLine.setAttribute('y1', last.y);
                previewLine.setAttribute('x2', last.x);
                previewLine.setAttribute('y2', last.y);
                this.previewGroup.appendChild(previewLine);
            }
        }

        completeBuilding() {
            if (this.pendingPoints.length < 3) {
                this.cancelPending();
                return null;
            }

            this.buildingCounter++;
            const building = {
                id: `building-${Date.now()}`,
                name: `Building-${this.buildingCounter}`,
                points: [...this.pendingPoints]
            };

            this.buildings.push(building);
            this.renderBuilding(building);
            this.cancelPending();
            this.notifyChange();

            return building;
        }

        cancelPending() {
            this.pendingPoints = [];
            this.previewGroup.style.display = 'none';
            this.previewGroup.innerHTML = '';
        }

        hasPendingPoints() {
            return this.pendingPoints.length > 0;
        }

        // ---- Rectangle tool ----
        startRect(x, y) {
            this.rectOrigin = { x, y };
            this.rectPreview = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
            this.rectPreview.classList.add('building-rect-preview');
            this.rectPreview.setAttribute('x', x);
            this.rectPreview.setAttribute('y', y);
            this.rectPreview.setAttribute('width', 0);
            this.rectPreview.setAttribute('height', 0);
            this.buildingsLayer.appendChild(this.rectPreview);
        }

        updateRect(x, y) {
            if (!this.rectOrigin || !this.rectPreview) return;
            const rx = Math.min(this.rectOrigin.x, x);
            const ry = Math.min(this.rectOrigin.y, y);
            const rw = Math.abs(x - this.rectOrigin.x);
            const rh = Math.abs(y - this.rectOrigin.y);
            this.rectPreview.setAttribute('x', rx);
            this.rectPreview.setAttribute('y', ry);
            this.rectPreview.setAttribute('width', rw);
            this.rectPreview.setAttribute('height', rh);
        }

        completeRect(x, y) {
            if (!this.rectOrigin) return null;
            const ox = this.rectOrigin.x;
            const oy = this.rectOrigin.y;

            // Remove preview
            if (this.rectPreview) {
                this.rectPreview.remove();
                this.rectPreview = null;
            }
            this.rectOrigin = null;

            // Ignore tiny rectangles (accidental clicks)
            if (Math.abs(x - ox) < 5 && Math.abs(y - oy) < 5) return null;

            const minX = Math.min(ox, x);
            const minY = Math.min(oy, y);
            const maxX = Math.max(ox, x);
            const maxY = Math.max(oy, y);

            this.pendingPoints = [
                { x: minX, y: minY },
                { x: maxX, y: minY },
                { x: maxX, y: maxY },
                { x: minX, y: maxY }
            ];
            return this.completeBuilding();
        }

        cancelRect() {
            if (this.rectPreview) {
                this.rectPreview.remove();
                this.rectPreview = null;
            }
            this.rectOrigin = null;
        }

        renderBuilding(building) {
            const group = document.createElementNS('http://www.w3.org/2000/svg', 'g');
            group.dataset.id = building.id;
            group.classList.add('building-group');

            const polygon = document.createElementNS('http://www.w3.org/2000/svg', 'polygon');
            polygon.classList.add('building-polygon');
            const pointsStr = building.points.map(p => `${p.x},${p.y}`).join(' ');
            polygon.setAttribute('points', pointsStr);

            const center = this.getPolygonCenter(building.points);
            const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
            text.classList.add('building-label');
            text.setAttribute('x', center.x);
            text.setAttribute('y', center.y);
            text.setAttribute('text-anchor', 'middle');
            text.setAttribute('dominant-baseline', 'middle');
            text.textContent = building.name;

            group.appendChild(polygon);
            group.appendChild(text);

            this.buildingsLayer.insertBefore(group, this.previewGroup);
        }

        getPolygonCenter(points) {
            let x = 0, y = 0;
            points.forEach(p => { x += p.x; y += p.y; });
            return { x: x / points.length, y: y / points.length };
        }

        selectBuilding(id) {
            if (this.selectedBuilding) {
                const prevGroup = this.getBuildingElement(this.selectedBuilding.id);
                if (prevGroup) prevGroup.classList.remove('selected');
            }

            this.selectedBuilding = this.buildings.find(b => b.id === id) || null;

            if (this.selectedBuilding) {
                const group = this.getBuildingElement(this.selectedBuilding.id);
                if (group) group.classList.add('selected');
            }

            if (this.onBuildingSelect) {
                this.onBuildingSelect(this.selectedBuilding);
            }
        }

        deselectAll(silent) {
            if (this.selectedBuilding) {
                const group = this.getBuildingElement(this.selectedBuilding.id);
                if (group) group.classList.remove('selected');
            }
            this.selectedBuilding = null;

            if (!silent && this.onBuildingSelect) {
                this.onBuildingSelect(null);
            }
        }

        getBuildingElement(id) {
            return this.buildingsLayer.querySelector(`[data-id="${id}"]`);
        }

        updateBuilding(id, updates) {
            const building = this.buildings.find(b => b.id === id);
            if (!building) return;

            Object.assign(building, updates);

            if (updates.name !== undefined) {
                const group = this.getBuildingElement(id);
                if (group) {
                    const text = group.querySelector('.building-label');
                    if (text) text.textContent = building.name;
                }
            }

            this.notifyChange();
        }

        deleteBuilding(id) {
            const index = this.buildings.findIndex(b => b.id === id);
            if (index === -1) return;

            this.buildings.splice(index, 1);

            const element = this.getBuildingElement(id);
            if (element) element.remove();

            if (this.selectedBuilding && this.selectedBuilding.id === id) {
                this.selectedBuilding = null;
                if (this.onBuildingSelect) {
                    this.onBuildingSelect(null);
                }
            }

            this.notifyChange();
        }

        pointInPolygon(x, y, points) {
            let inside = false;
            for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
                const xi = points[i].x, yi = points[i].y;
                const xj = points[j].x, yj = points[j].y;
                const intersect = ((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi);
                if (intersect) inside = !inside;
            }
            return inside;
        }

        getBuildingAtPoint(x, y) {
            return this.buildings.find(b => this.pointInPolygon(x, y, b.points)) || null;
        }

        notifyChange() {
            if (this.onBuildingsChange) {
                this.onBuildingsChange(this.buildings);
            }
        }

        getState() {
            return {
                buildings: JSON.parse(JSON.stringify(this.buildings)),
                buildingCounter: this.buildingCounter
            };
        }

        setState(state) {
            const groups = this.buildingsLayer.querySelectorAll('.building-group');
            groups.forEach(g => g.remove());

            this.buildings = [];
            this.selectedBuilding = null;

            state.buildings.forEach(data => {
                this.buildings.push(data);
                this.renderBuilding(data);
            });

            this.buildingCounter = state.buildingCounter || this.buildings.length;
            this.notifyChange();
        }

        reset() {
            const groups = this.buildingsLayer.querySelectorAll('.building-group');
            groups.forEach(g => g.remove());

            this.buildings = [];
            this.selectedBuilding = null;
            this.buildingCounter = 0;
            this.cancelPending();
            this.notifyChange();
        }
    }

    window.CMT.BuildingManager = BuildingManager;
})();
