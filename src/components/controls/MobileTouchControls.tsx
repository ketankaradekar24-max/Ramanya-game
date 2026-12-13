import React, { useRef, useState } from 'react';
import { Crosshair, Zap, ArrowUp, Swords, Shield, Map as MapIcon } from 'lucide-react';
import type { WeaponId } from '../../game/core/types';
import type { InputManager } from '../../game/input/InputManager';

interface MobileTouchControlsProps {
  input: InputManager;
  equippedWeaponId: WeaponId;
  touchSensitivity: number;
  onOpenMap: () => void;
}

export const MobileTouchControls: React.FC<MobileTouchControlsProps> = ({
  input,
  equippedWeaponId,
  touchSensitivity,
  onOpenMap,
}) => {
  const [knob, setKnob] = useState({ x: 0, y: 0, active: false });
  const [sprintOn, setSprintOn] = useState(false);
  const [aimOn, setAimOn] = useState(false);
  const [shootDown, setShootDown] = useState(false);

  const joyTouchId = useRef<number | null>(null);
  const joyOrigin = useRef({ x: 0, y: 0 });
  const lookTouchId = useRef<number | null>(null);
  const lastLook = useRef({ x: 0, y: 0 });

  const maxRadius = 46;
  const isBow = equippedWeaponId === 'kodanda_bow' || equippedWeaponId === 'agneyastra_bow';
  const isSword = equippedWeaponId === 'khanda_sword';

  const handleJoyStart = (e: React.TouchEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (joyTouchId.current !== null) return;
    const t = e.changedTouches[0];
    joyTouchId.current = t.identifier;
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    joyOrigin.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    updateJoystick(t.clientX, t.clientY);
  };

  const handleJoyMove = (e: React.TouchEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (joyTouchId.current === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === joyTouchId.current) {
        updateJoystick(t.clientX, t.clientY);
        break;
      }
    }
  };

  const handleJoyEnd = (e: React.TouchEvent) => {
    e.preventDefault();
    e.stopPropagation();
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === joyTouchId.current) {
        joyTouchId.current = null;
        setKnob({ x: 0, y: 0, active: false });
        input.setVirtualMove(0, 0);
        break;
      }
    }
  };

  const updateJoystick = (cx: number, cy: number) => {
    let dx = cx - joyOrigin.current.x;
    let dy = cy - joyOrigin.current.y;
    const dist = Math.hypot(dx, dy);
    if (dist > maxRadius) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }
    setKnob({ x: dx, y: dy, active: true });
    input.setVirtualMove(dx / maxRadius, -dy / maxRadius);
  };

  const handleLookStart = (e: React.TouchEvent) => {
    e.preventDefault();
    if (lookTouchId.current !== null) return;
    const t = e.changedTouches[0];
    lookTouchId.current = t.identifier;
    lastLook.current = { x: t.clientX, y: t.clientY };
  };

  const handleLookMove = (e: React.TouchEvent) => {
    e.preventDefault();
    if (lookTouchId.current === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === lookTouchId.current) {
        const dx = (t.clientX - lastLook.current.x) * 1.45 * touchSensitivity;
        const dy = (t.clientY - lastLook.current.y) * 1.45 * touchSensitivity;
        lastLook.current = { x: t.clientX, y: t.clientY };
        input.addTouchLookDelta(dx, dy);
        break;
      }
    }
  };

  const handleLookEnd = (e: React.TouchEvent) => {
    e.preventDefault();
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === lookTouchId.current) {
        lookTouchId.current = null;
        break;
      }
    }
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-25 select-none">
      {/* Right Half Camera Touch-Drag Zone */}
      <div
        className="pointer-events-auto fixed top-14 right-0 bottom-0 left-1/2 touch-none"
        onTouchStart={handleLookStart}
        onTouchMove={handleLookMove}
        onTouchEnd={handleLookEnd}
        onTouchCancel={handleLookEnd}
      />

      {/* Left Virtual Movement Joystick */}
      <div
        className="pointer-events-auto fixed bottom-6 left-5 flex h-28 w-28 items-center justify-center rounded-full border border-amber-200/25 bg-[#0c100e]/60 touch-none"
        onTouchStart={handleJoyStart}
        onTouchMove={handleJoyMove}
        onTouchEnd={handleJoyEnd}
        onTouchCancel={handleJoyEnd}
      >
        <div className="h-14 w-14 rounded-full border border-white/10" />
        <div
          className={`absolute h-11 w-11 rounded-full border transition-colors ${
            knob.active
              ? 'border-amber-300 bg-amber-400/40'
              : 'border-amber-200/40 bg-stone-200/25'
          }`}
          style={{
            transform: `translate(${knob.x}px, ${knob.y}px)`,
          }}
        />
      </div>

      {/* Right Action Cluster */}
      <div className="pointer-events-none fixed right-5 bottom-6 flex items-end gap-3">
        <div className="flex flex-col gap-3">
          {/* Quick World Map */}
          <button
            type="button"
            onTouchStart={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onOpenMap();
            }}
            className="pointer-events-auto flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-[#0c100e]/75 text-amber-300 touch-none"
            aria-label="Open World Map"
          >
            <MapIcon className="h-4 w-4" />
          </button>

          {/* Sprint Toggle */}
          <button
            type="button"
            onTouchStart={(e) => {
              e.preventDefault();
              e.stopPropagation();
              const next = !sprintOn;
              setSprintOn(next);
              input.setTouchSprint(next);
            }}
            className={`pointer-events-auto flex h-12 w-12 items-center justify-center rounded-full border text-xs font-semibold touch-none ${
              sprintOn
                ? 'border-amber-300 bg-amber-500/35 text-amber-100'
                : 'border-white/20 bg-[#0c100e]/75 text-stone-200'
            }`}
            aria-label="Sprint"
          >
            <Zap className="h-5 w-5" />
          </button>

          {/* Aim / Shield Guard Toggle */}
          <button
            type="button"
            onTouchStart={(e) => {
              e.preventDefault();
              e.stopPropagation();
              const next = !aimOn;
              setAimOn(next);
              input.setTouchAim(next);
            }}
            className={`pointer-events-auto flex h-12 w-12 items-center justify-center rounded-full border text-xs font-semibold touch-none ${
              aimOn
                ? 'border-amber-300 bg-amber-500/35 text-amber-100'
                : 'border-white/20 bg-[#0c100e]/75 text-stone-200'
            }`}
            aria-label={isSword ? 'Shield Guard' : 'Aim'}
          >
            {isSword ? <Shield className="h-5 w-5" /> : <Crosshair className="h-5 w-5" />}
          </button>
        </div>

        <div className="flex flex-col items-center gap-3">
          {/* Cycle Active Weapon */}
          <button
            type="button"
            onTouchStart={(e) => {
              e.preventDefault();
              e.stopPropagation();
              input.triggerCycleWeapon();
            }}
            className="pointer-events-auto flex h-11 w-11 items-center justify-center rounded-full border border-amber-300/60 bg-amber-500/25 text-amber-200 touch-none"
            aria-label="Cycle Weapon"
          >
            <Swords className="h-4 w-4" />
          </button>

          {/* Shoot / Strike / Throw */}
          <button
            type="button"
            onTouchStart={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setShootDown(true);
              input.setTouchShoot(true);
            }}
            onTouchEnd={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setShootDown(false);
              input.setTouchShoot(false);
            }}
            onTouchCancel={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setShootDown(false);
              input.setTouchShoot(false);
            }}
            className={`pointer-events-auto flex h-16 w-16 items-center justify-center rounded-full border text-xs font-bold touch-none ${
              shootDown
                ? 'border-amber-200 bg-amber-500/50 text-white'
                : 'border-amber-300/45 bg-[#19150c]/85 text-amber-200'
            }`}
            aria-label={isBow ? 'Draw and Shoot' : 'Attack'}
          >
            {isBow ? 'Shoot' : isSword ? 'Slash' : 'Hurl'}
          </button>

          {/* Jump */}
          <button
            type="button"
            onTouchStart={(e) => {
              e.preventDefault();
              e.stopPropagation();
              input.triggerJump();
            }}
            className="pointer-events-auto flex h-13 w-13 items-center justify-center rounded-full border border-white/25 bg-[#0c100e]/80 text-stone-100 touch-none"
            aria-label="Jump"
          >
            <ArrowUp className="h-5 w-5" />
          </button>
        </div>
      </div>
    </div>
  );
};
