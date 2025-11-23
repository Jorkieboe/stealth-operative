import * as THREE from 'three';
import { Obstacle } from '../types';

interface Node {
    x: number;
    y: number;
    walkable: boolean;
    g: number; // Cost from start
    h: number; // Heuristic to end
    f: number; // Total cost
    parent: Node | null;
}

export class Pathfinder {
    private grid: Node[][];
    private width: number;
    private height: number;
    private offset: number; // To handle negative coordinates

    constructor(width: number, height: number, obstacles: Obstacle[]) {
        this.width = width;
        this.height = height;
        this.offset = width / 2; // Assuming centered at 0,0
        this.grid = [];

        this.initializeGrid();
        this.markObstacles(obstacles);
    }

    private initializeGrid() {
        for (let x = 0; x < this.width; x++) {
            this.grid[x] = [];
            for (let y = 0; y < this.height; y++) {
                this.grid[x][y] = {
                    x,
                    y,
                    walkable: true,
                    g: 0,
                    h: 0,
                    f: 0,
                    parent: null
                };
            }
        }
    }

    private markObstacles(obstacles: Obstacle[]) {
        // Grid cell size is 1 unit
        for (const obs of obstacles) {
            // Convert world bounds to grid bounds
            const minX = Math.floor(obs.position.x - obs.size.x / 2 + this.offset);
            const maxX = Math.ceil(obs.position.x + obs.size.x / 2 + this.offset);
            const minZ = Math.floor(obs.position.z - obs.size.z / 2 + this.offset);
            const maxZ = Math.ceil(obs.position.z + obs.size.z / 2 + this.offset);

            // Add a small buffer for guard radius (0.5)
            const buffer = 1;

            for (let x = minX - buffer; x < maxX + buffer; x++) {
                for (let z = minZ - buffer; z < maxZ + buffer; z++) {
                    if (this.isValid(x, z)) {
                        this.grid[x][z].walkable = false;
                    }
                }
            }
        }
    }

    private isValid(x: number, y: number): boolean {
        return x >= 0 && x < this.width && y >= 0 && y < this.height;
    }

    private heuristic(a: Node, b: Node): number {
        // Manhattan distance is faster, Euclidean is more accurate for diagonal
        // Using Euclidean for smoother paths
        return Math.sqrt(Math.pow(a.x - b.x, 2) + Math.pow(a.y - b.y, 2));
    }

    public findPath(startPos: THREE.Vector3, endPos: THREE.Vector3): THREE.Vector3[] {
        const startX = Math.floor(startPos.x + this.offset);
        const startY = Math.floor(startPos.z + this.offset);
        const endX = Math.floor(endPos.x + this.offset);
        const endY = Math.floor(endPos.z + this.offset);

        if (!this.isValid(startX, startY) || !this.isValid(endX, endY)) {
            return [];
        }

        // Reset grid for new search
        // Optimization: Could use a search ID instead of full reset if performance is an issue
        for (let x = 0; x < this.width; x++) {
            for (let y = 0; y < this.height; y++) {
                this.grid[x][y].g = 0;
                this.grid[x][y].h = 0;
                this.grid[x][y].f = 0;
                this.grid[x][y].parent = null;
            }
        }

        const startNode = this.grid[startX][startY];
        const endNode = this.grid[endX][endY];

        // If target is unwalkable, find nearest walkable neighbor
        if (!endNode.walkable) {
            // Simple fallback: don't pathfind if target is inside a wall
            return [];
        }

        const openList: Node[] = [];
        const closedList: Set<Node> = new Set();

        openList.push(startNode);

        while (openList.length > 0) {
            // Sort by lowest f cost
            openList.sort((a, b) => a.f - b.f);
            const currentNode = openList.shift()!;

            if (currentNode === endNode) {
                return this.reconstructPath(currentNode);
            }

            closedList.add(currentNode);

            const neighbors = this.getNeighbors(currentNode);
            for (const neighbor of neighbors) {
                if (closedList.has(neighbor) || !neighbor.walkable) {
                    continue;
                }

                const gScore = currentNode.g + 1; // Cost of 1 to move to neighbor
                let gScoreIsBest = false;

                if (!openList.includes(neighbor)) {
                    gScoreIsBest = true;
                    neighbor.h = this.heuristic(neighbor, endNode);
                    openList.push(neighbor);
                } else if (gScore < neighbor.g) {
                    gScoreIsBest = true;
                }

                if (gScoreIsBest) {
                    neighbor.parent = currentNode;
                    neighbor.g = gScore;
                    neighbor.f = neighbor.g + neighbor.h;
                }
            }
        }

        return []; // No path found
    }

    private getNeighbors(node: Node): Node[] {
        const neighbors: Node[] = [];
        const dirs = [
            { x: 0, y: -1 }, // Up
            { x: 0, y: 1 },  // Down
            { x: -1, y: 0 }, // Left
            { x: 1, y: 0 },  // Right
            // Diagonals
            { x: -1, y: -1 },
            { x: 1, y: -1 },
            { x: -1, y: 1 },
            { x: 1, y: 1 }
        ];

        for (const dir of dirs) {
            const x = node.x + dir.x;
            const y = node.y + dir.y;

            if (this.isValid(x, y)) {
                // For diagonals, check if adjacent cardinals are walkable to prevent cutting corners through walls
                if (Math.abs(dir.x) === 1 && Math.abs(dir.y) === 1) {
                    if (!this.grid[node.x + dir.x][node.y].walkable || !this.grid[node.x][node.y + dir.y].walkable) {
                        continue;
                    }
                }
                neighbors.push(this.grid[x][y]);
            }
        }

        return neighbors;
    }

    private reconstructPath(node: Node): THREE.Vector3[] {
        const path: THREE.Vector3[] = [];
        let curr: Node | null = node;

        while (curr) {
            path.push(new THREE.Vector3(curr.x - this.offset, 1, curr.y - this.offset));
            curr = curr.parent;
        }

        return path.reverse();
    }

    // Helper to update obstacles dynamically (e.g. door opening/closing)
    public updateObstacles(obstacles: Obstacle[]) {
        this.initializeGrid(); // Reset walkability
        this.markObstacles(obstacles);
    }
}
