// Camera Mapping Tool - ConnectionManager
// Manages point-to-point connection lines with snapping

(function() {
    'use strict';

    class ConnectionManager {
        constructor(connectionsLayer, mapManager) {
            this.connectionsLayer = connectionsLayer;
            this.mapManager = mapManager;
            this.connections = [];
            this.selectedConnection = null;
            this.connectionCounter = 0;

            // For creating new connections
            this.pendingPoint = null;
            this.previewLine = null;

            this.onConnectionSelect = null;
            this.onConnectionsChange = null;

            // Snap distance in image coordinates
            this.snapDistance = 15;

            this.init();
        }

        init() {
            // Create preview line element
            this.previewLine = document.createElementNS('http://www.w3.org/2000/svg', 'line');
            this.previewLine.classList.add('connection-line', 'preview');
            this.previewLine.style.display = 'none';
            this.connectionsLayer.appendChild(this.previewLine);
        }

        // Get all unique points from all connections
        getAllPoints() {
            const points = [];
            this.connections.forEach(conn => {
                points.push({ x: conn.x1, y: conn.y1, connectionId: conn.id, endpoint: 1 });
                points.push({ x: conn.x2, y: conn.y2, connectionId: conn.id, endpoint: 2 });
            });
            return points;
        }

        // Get deduplicated antenna endpoints (unique by position)
        getUniqueAntennas() {
            const seen = new Set();
            const antennas = [];
            let counter = 0;
            this.connections.forEach(conn => {
                const key1 = `${conn.x1},${conn.y1}`;
                if (!seen.has(key1)) {
                    seen.add(key1);
                    counter++;
                    antennas.push({ x: conn.x1, y: conn.y1, name: `Antenna-${counter}` });
                }
                const key2 = `${conn.x2},${conn.y2}`;
                if (!seen.has(key2)) {
                    seen.add(key2);
                    counter++;
                    antennas.push({ x: conn.x2, y: conn.y2, name: `Antenna-${counter}` });
                }
            });
            return antennas;
        }

        // Find nearest existing point within snap distance
        findNearestPoint(x, y) {
            const points = this.getAllPoints();
            let nearest = null;
            let minDist = this.snapDistance;

            points.forEach(point => {
                const dist = Math.sqrt(Math.pow(point.x - x, 2) + Math.pow(point.y - y, 2));
                if (dist < minDist) {
                    minDist = dist;
                    nearest = point;
                }
            });

            return nearest;
        }

        startConnection(x, y) {
            // Check if clicking near an existing point
            const nearestPoint = this.findNearestPoint(x, y);
            if (nearestPoint) {
                x = nearestPoint.x;
                y = nearestPoint.y;
            }

            this.pendingPoint = { x, y };
            this.previewLine.setAttribute('x1', x);
            this.previewLine.setAttribute('y1', y);
            this.previewLine.setAttribute('x2', x);
            this.previewLine.setAttribute('y2', y);
            this.previewLine.style.display = 'block';
        }

        updatePreview(x, y) {
            if (this.pendingPoint) {
                this.previewLine.setAttribute('x2', x);
                this.previewLine.setAttribute('y2', y);
            }
        }

        completeConnection(x, y) {
            if (!this.pendingPoint) return null;

            // Check if clicking near an existing point
            const nearestPoint = this.findNearestPoint(x, y);
            if (nearestPoint) {
                x = nearestPoint.x;
                y = nearestPoint.y;
            }

            // Don't create a zero-length connection
            if (x === this.pendingPoint.x && y === this.pendingPoint.y) {
                this.cancelPending();
                return null;
            }

            this.connectionCounter++;
            const connection = {
                id: `connection-${Date.now()}`,
                name: `Connection-${this.connectionCounter}`,
                x1: this.pendingPoint.x,
                y1: this.pendingPoint.y,
                x2: x,
                y2: y
            };

            this.connections.push(connection);
            this.renderConnection(connection);
            this.cancelPending();
            this.notifyChange();

            return connection;
        }

        cancelPending() {
            this.pendingPoint = null;
            this.previewLine.style.display = 'none';
        }

        hasPendingPoint() {
            return this.pendingPoint !== null;
        }

        renderConnection(connection) {
            const group = document.createElementNS('http://www.w3.org/2000/svg', 'g');
            group.dataset.id = connection.id;

            // Line
            const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
            line.classList.add('connection-line');
            line.setAttribute('x1', connection.x1);
            line.setAttribute('y1', connection.y1);
            line.setAttribute('x2', connection.x2);
            line.setAttribute('y2', connection.y2);

            // End points
            const point1 = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
            point1.classList.add('connection-point');
            point1.setAttribute('cx', connection.x1);
            point1.setAttribute('cy', connection.y1);
            point1.setAttribute('r', 6);
            point1.dataset.x = connection.x1;
            point1.dataset.y = connection.y1;

            const point2 = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
            point2.classList.add('connection-point');
            point2.setAttribute('cx', connection.x2);
            point2.setAttribute('cy', connection.y2);
            point2.setAttribute('r', 6);
            point2.dataset.x = connection.x2;
            point2.dataset.y = connection.y2;

            group.appendChild(line);
            group.appendChild(point1);
            group.appendChild(point2);

            // Click handler for points - handle connection mode
            const handlePointClick = (e, x, y) => {
                e.stopPropagation();
                if (this.mapManager.mode === 'add-connection') {
                    if (this.hasPendingPoint()) {
                        this.completeConnection(x, y);
                    } else {
                        this.startConnection(x, y);
                    }
                } else {
                    this.selectConnection(connection.id);
                }
            };

            point1.addEventListener('click', (e) => handlePointClick(e, connection.x1, connection.y1));
            point2.addEventListener('click', (e) => handlePointClick(e, connection.x2, connection.y2));

            // Click on line to select
            line.addEventListener('click', (e) => {
                e.stopPropagation();
                if (this.mapManager.mode !== 'add-connection') {
                    this.selectConnection(connection.id);
                }
            });

            // Insert before preview line
            this.connectionsLayer.insertBefore(group, this.previewLine);
        }

        selectConnection(id) {
            // Deselect previous
            if (this.selectedConnection) {
                const prevGroup = this.getConnectionElement(this.selectedConnection.id);
                if (prevGroup) {
                    prevGroup.querySelector('.connection-line').classList.remove('selected');
                    prevGroup.querySelectorAll('.connection-point').forEach(p => p.classList.remove('selected'));
                }
            }

            this.selectedConnection = this.connections.find(c => c.id === id) || null;

            if (this.selectedConnection) {
                const group = this.getConnectionElement(this.selectedConnection.id);
                if (group) {
                    group.querySelector('.connection-line').classList.add('selected');
                    group.querySelectorAll('.connection-point').forEach(p => p.classList.add('selected'));
                }
            }

            if (this.onConnectionSelect) {
                this.onConnectionSelect(this.selectedConnection);
            }
        }

        deselectAll(silent) {
            if (this.selectedConnection) {
                const group = this.getConnectionElement(this.selectedConnection.id);
                if (group) {
                    group.querySelector('.connection-line').classList.remove('selected');
                    group.querySelectorAll('.connection-point').forEach(p => p.classList.remove('selected'));
                }
            }
            this.selectedConnection = null;

            if (!silent && this.onConnectionSelect) {
                this.onConnectionSelect(null);
            }
        }

        getConnectionElement(id) {
            return this.connectionsLayer.querySelector(`[data-id="${id}"]`);
        }

        updateConnection(id, updates) {
            const connection = this.connections.find(c => c.id === id);
            if (!connection) return;

            Object.assign(connection, updates);
            this.notifyChange();
        }

        deleteConnection(id) {
            const index = this.connections.findIndex(c => c.id === id);
            if (index === -1) return;

            this.connections.splice(index, 1);

            const element = this.getConnectionElement(id);
            if (element) element.remove();

            if (this.selectedConnection && this.selectedConnection.id === id) {
                this.selectedConnection = null;
                if (this.onConnectionSelect) {
                    this.onConnectionSelect(null);
                }
            }

            this.notifyChange();
        }

        notifyChange() {
            if (this.onConnectionsChange) {
                this.onConnectionsChange(this.connections);
            }
        }

        getState() {
            return {
                connections: JSON.parse(JSON.stringify(this.connections)),
                connectionCounter: this.connectionCounter
            };
        }

        setState(state) {
            // Clear existing connections (except preview line)
            const groups = this.connectionsLayer.querySelectorAll('g');
            groups.forEach(g => g.remove());

            this.connections = [];
            this.selectedConnection = null;

            state.connections.forEach(connData => {
                this.connections.push(connData);
                this.renderConnection(connData);
            });

            this.connectionCounter = state.connectionCounter || this.connections.length;
            this.notifyChange();
        }

        reset() {
            const groups = this.connectionsLayer.querySelectorAll('g');
            groups.forEach(g => g.remove());

            this.connections = [];
            this.selectedConnection = null;
            this.connectionCounter = 0;
            this.cancelPending();
            this.notifyChange();
        }
    }

    window.CMT.ConnectionManager = ConnectionManager;
})();
