
export interface Point {
  x: number;
  y: number;
}

export interface Spin {
  vertical: number; // -1 (bottom/draw) to 1 (top/follow)
  horizontal: number; // -1 (left) to 1 (right)
}

export enum BallType {
  CUE = 'CUE',
  OBJECT = 'OBJECT'
}

export interface TableBounds {
  width: number;
  height: number;
}
