import type { InputSnapshot } from '../core/types';

export class InputManager {
  private keys = new Set<string>();
  private mouseButtons = new Set<number>();
  private lookDeltaX = 0;
  private lookDeltaY = 0;
  private virtualMoveX = 0;
  private virtualMoveY = 0;
  private virtualSprint = false;
  private virtualAim = false;
  private virtualShootHeld = false;

  private jumpQueued = false;
  private shootJustPressedQueued = false;
  private shootReleasedQueued = false;
  private toggleBowQueued = false;
  private cycleWeaponQueued = false;
  private selectedSlotQueued: number | null = null;
  private interactQueued = false;
  private openMapQueued = false;
  private pauseQueued = false;

  private isPointerLocked = false;
  private isMouseDragging = false;
  private lastMouseX = 0;
  private lastMouseY = 0;
  private canvasEl: HTMLElement | null = null;
  private canLockPointer = true;

  private onKeyDownBound: (e: KeyboardEvent) => void;
  private onKeyUpBound: (e: KeyboardEvent) => void;
  private onMouseDownBound: (e: MouseEvent) => void;
  private onMouseUpBound: (e: MouseEvent) => void;
  private onMouseMoveBound: (e: MouseEvent) => void;
  private onContextMenuBound: (e: MouseEvent) => void;
  private onPointerLockChangeBound: () => void;
  private onBlurBound: () => void;

  constructor() {
    this.onKeyDownBound = this.handleKeyDown.bind(this);
    this.onKeyUpBound = this.handleKeyUp.bind(this);
    this.onMouseDownBound = this.handleMouseDown.bind(this);
    this.onMouseUpBound = this.handleMouseUp.bind(this);
    this.onMouseMoveBound = this.handleMouseMove.bind(this);
    this.onContextMenuBound = (e: MouseEvent) => e.preventDefault();
    this.onPointerLockChangeBound = () => {
      this.isPointerLocked = document.pointerLockElement === this.canvasEl;
    };
    this.onBlurBound = () => {
      this.keys.clear();
      this.mouseButtons.clear();
      this.isMouseDragging = false;
    };
  }

  attach(canvas: HTMLElement): void {
    this.canvasEl = canvas;
    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);
    window.addEventListener('blur', this.onBlurBound);
    document.addEventListener('pointerlockchange', this.onPointerLockChangeBound);
    canvas.addEventListener('mousedown', this.onMouseDownBound);
    window.addEventListener('mouseup', this.onMouseUpBound);
    window.addEventListener('mousemove', this.onMouseMoveBound);
    canvas.addEventListener('contextmenu', this.onContextMenuBound);
  }

  detach(): void {
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);
    window.removeEventListener('blur', this.onBlurBound);
    document.removeEventListener('pointerlockchange', this.onPointerLockChangeBound);
    if (this.canvasEl) {
      this.canvasEl.removeEventListener('mousedown', this.onMouseDownBound);
      this.canvasEl.removeEventListener('contextmenu', this.onContextMenuBound);
    }
    window.removeEventListener('mouseup', this.onMouseUpBound);
    window.removeEventListener('mousemove', this.onMouseMoveBound);
    this.releasePointerLock();
    this.canvasEl = null;
  }

  setPointerLockAllowed(allowed: boolean): void {
    this.canLockPointer = allowed;
    if (!allowed) {
      this.releasePointerLock();
    }
  }

  requestPointerLock(): void {
    if (!this.canLockPointer || !this.canvasEl) return;
    if (document.pointerLockElement !== this.canvasEl && this.canvasEl.requestPointerLock) {
      try {
        const res = this.canvasEl.requestPointerLock() as unknown as Promise<void> | undefined;
        if (res && typeof res.catch === 'function') {
          res.catch(() => {
            // Pointer lock may be blocked in embedded previews; drag-look fallback stays active
          });
        }
      } catch {
        // Fallback to drag look
      }
    }
  }

  releasePointerLock(): void {
    if (document.pointerLockElement) {
      try {
        document.exitPointerLock();
      } catch {
        // Ignore
      }
    }
    this.isPointerLocked = false;
  }

  get pointerLocked(): boolean {
    return this.isPointerLocked;
  }

  // Mobile Touch Controls API
  setVirtualMove(x: number, y: number): void {
    this.virtualMoveX = Math.max(-1, Math.min(1, x));
    this.virtualMoveY = Math.max(-1, Math.min(1, y));
  }

  addTouchLookDelta(dx: number, dy: number): void {
    this.lookDeltaX += dx;
    this.lookDeltaY += dy;
  }

  setTouchSprint(active: boolean): void {
    this.virtualSprint = active;
  }

  setTouchAim(active: boolean): void {
    this.virtualAim = active;
  }

  setTouchShoot(active: boolean): void {
    if (!this.virtualShootHeld && active) {
      this.shootJustPressedQueued = true;
    }
    if (this.virtualShootHeld && !active) {
      this.shootReleasedQueued = true;
    }
    this.virtualShootHeld = active;
  }

  triggerJump(): void {
    this.jumpQueued = true;
  }

  triggerToggleBow(): void {
    this.cycleWeaponQueued = true;
  }

  triggerCycleWeapon(): void {
    this.cycleWeaponQueued = true;
  }

  triggerSelectWeapon(slot: number): void {
    this.selectedSlotQueued = slot;
  }

  triggerOpenMap(): void {
    this.openMapQueued = true;
  }

  triggerInteract(): void {
    this.interactQueued = true;
  }

  triggerPause(): void {
    this.pauseQueued = true;
  }

  private handleKeyDown(e: KeyboardEvent): void {
    const code = e.code;
    if (code === 'Space' && !e.repeat) {
      this.jumpQueued = true;
    }
    if (code === 'KeyQ' && !e.repeat) {
      this.cycleWeaponQueued = true;
    }
    if (code === 'KeyB' && !e.repeat) {
      this.toggleBowQueued = true;
    }
    if (!e.repeat && (code === 'Digit1' || code === 'Digit2' || code === 'Digit3' || code === 'Digit4')) {
      this.selectedSlotQueued = Number(code.replace('Digit', ''));
    }
    if ((code === 'KeyE' || code === 'KeyF' || code === 'KeyR') && !e.repeat) {
      this.interactQueued = true;
    }
    if (code === 'KeyM' && !e.repeat) {
      this.openMapQueued = true;
    }
    if (code === 'Escape' && !e.repeat) {
      this.pauseQueued = true;
    }
    this.keys.add(code);
  }

  private handleKeyUp(e: KeyboardEvent): void {
    this.keys.delete(e.code);
  }

  private handleMouseDown(e: MouseEvent): void {
    if (!this.canLockPointer) return;
    if (!this.isPointerLocked) {
      this.requestPointerLock();
    }
    if (e.button === 0 && !this.mouseButtons.has(0)) {
      this.shootJustPressedQueued = true;
    }
    this.mouseButtons.add(e.button);
    if (e.button === 0) {
      this.isMouseDragging = true;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
    }
  }

  private handleMouseUp(e: MouseEvent): void {
    if (e.button === 0 && this.mouseButtons.has(0)) {
      this.shootReleasedQueued = true;
    }
    this.mouseButtons.delete(e.button);
    if (e.button === 0) {
      this.isMouseDragging = false;
    }
  }

  private handleMouseMove(e: MouseEvent): void {
    if (!this.canLockPointer) return;
    if (this.isPointerLocked) {
      this.lookDeltaX += e.movementX;
      this.lookDeltaY += e.movementY;
    } else if (this.isMouseDragging || this.mouseButtons.has(2)) {
      const dx = e.clientX - this.lastMouseX;
      const dy = e.clientY - this.lastMouseY;
      this.lookDeltaX += dx;
      this.lookDeltaY += dy;
    }
    this.lastMouseX = e.clientX;
    this.lastMouseY = e.clientY;
  }

  consumeSnapshot(): InputSnapshot {
    let kbX = 0;
    let kbY = 0;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) kbX += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) kbX -= 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) kbY += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) kbY -= 1;

    let moveX = kbX + this.virtualMoveX;
    let moveY = kbY + this.virtualMoveY;
    const len = Math.hypot(moveX, moveY);
    if (len > 1) {
      moveX /= len;
      moveY /= len;
    }

    const snap: InputSnapshot = {
      moveX,
      moveY,
      lookDeltaX: this.lookDeltaX,
      lookDeltaY: this.lookDeltaY,
      sprint: this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.virtualSprint,
      jumpPressed: this.jumpQueued,
      aimHeld: this.mouseButtons.has(2) || this.virtualAim,
      blockHeld: this.mouseButtons.has(2) || this.virtualAim,
      shootDown: this.mouseButtons.has(0) || this.virtualShootHeld,
      shootJustPressed: this.shootJustPressedQueued,
      shootReleased: this.shootReleasedQueued,
      toggleBowPressed: this.toggleBowQueued,
      cycleWeaponPressed: this.cycleWeaponQueued,
      selectWeaponSlot: this.selectedSlotQueued,
      interactPressed: this.interactQueued,
      openMapPressed: this.openMapQueued,
      pausePressed: this.pauseQueued,
    };

    this.lookDeltaX = 0;
    this.lookDeltaY = 0;
    this.jumpQueued = false;
    this.shootJustPressedQueued = false;
    this.shootReleasedQueued = false;
    this.toggleBowQueued = false;
    this.cycleWeaponQueued = false;
    this.selectedSlotQueued = null;
    this.interactQueued = false;
    this.openMapQueued = false;
    this.pauseQueued = false;

    return snap;
  }

  resetTransient(): void {
    this.keys.clear();
    this.mouseButtons.clear();
    this.lookDeltaX = 0;
    this.lookDeltaY = 0;
    this.virtualMoveX = 0;
    this.virtualMoveY = 0;
    this.virtualSprint = false;
    this.virtualAim = false;
    this.virtualShootHeld = false;
    this.jumpQueued = false;
    this.shootJustPressedQueued = false;
    this.shootReleasedQueued = false;
    this.toggleBowQueued = false;
    this.cycleWeaponQueued = false;
    this.selectedSlotQueued = null;
    this.interactQueued = false;
    this.openMapQueued = false;
    this.pauseQueued = false;
  }
}
