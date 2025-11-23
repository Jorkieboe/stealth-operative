import * as THREE from 'three';

export enum GameStatus {
  MENU = 'MENU',
  PLAYING = 'PLAYING',
  GAME_OVER = 'GAME_OVER',
  VICTORY = 'VICTORY'
}

export interface GuardData {
  id: number;
  position: THREE.Vector3;
  rotation: number; // Y-axis rotation in radians
  waypoints: THREE.Vector3[];
  currentWaypointIndex: number;
  state: 'PATROL' | 'INVESTIGATE' | 'ALERT' | 'DEAD';
  waitTimer: number; // Time to wait at a waypoint
  investigationTarget?: THREE.Vector3;
  detection: number; // 0 to 1. 1 = Caught.
  path?: THREE.Vector3[];
}

export interface RockData {
  id: number;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  active: boolean;
  landed: boolean;
  landedTime: number;
}

export interface Obstacle {
  position: THREE.Vector3;
  size: THREE.Vector3;
}

export interface KeyData {
  position: THREE.Vector3;
  collected: boolean;
}

export interface DoorData {
  position: THREE.Vector3;
  size: THREE.Vector3;
  isOpen: boolean;
}

export const CONSTANTS = {
  PLAYER_SPEED_WALK: 8,
  PLAYER_SPEED_CROUCH: 3.5,
  NOISE_DIST_WALK: 15,
  NOISE_DIST_CROUCH: 2,

  GUARD_SPEED: 3,
  GUARD_CHASE_SPEED: 5.0,
  GUARD_FOV: Math.PI / 3, // 60 degrees
  GUARD_FOV_NARROW: Math.PI / 6, // 30 degrees
  GUARD_VIEW_DIST: 12,
  GUARD_HEAR_DIST: 16, // For rocks
  KILL_DIST: 3.5,
  ROCK_THROW_FORCE: 20,
  DETECTION_SPEED: 1.2, // Seconds to fill meter (1/speed)
  DETECTION_DECAY: 0.5,
};