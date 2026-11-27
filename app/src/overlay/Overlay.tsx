import { useEffect, useRef, useSyncExternalStore } from 'react';
import { getDiscrete, onFrame, subscribeDiscrete, type Target } from '../state/frame';
import { ContactPanel } from './ContactPanel';
import { DetailCard } from './DetailCard';
import { Ending } from './Ending';
import { OverviewLayer } from './OverviewLayer';
import css from './Overlay.module.css';
import { ProgressRail } from './ProgressRail';
import { TopBar } from './TopBar';

export type Actions = { goTo: (stop: number) => void; open: (t: Target) => void; closeDetail: () => void; openContact: () => void; closeContact: () => void };

// Readable layer: real HTML on top of the canvas. Structure follows discrete state (React);
// positions and fades follow the per-frame view (direct DOM writes, no re-render per frame).
export function Overlay({ actions }: { actions: Actions }) {
  const d = useSyncExternalStore(subscribeDiscrete, getDiscrete);
  const root = useRef<HTMLDivElement>(null);
  // Stay hidden until the scene draws its first frame, so no text shows over a blank screen
  // while WebGL starts up. From then on the frame loop drives every fade.
  useEffect(() => {
    const off = onFrame(() => {
      root.current?.classList.add(css.ready);
      off();
    });
    return off;
  }, []);
  return (
    <div ref={root} className={css.overlay}>
      <OverviewLayer actions={actions} />
      <Ending goTo={actions.goTo} />
      <ProgressRail stop={d.stop} goTo={actions.goTo} />
      <TopBar stop={d.stop} actions={actions} />
      {d.detail && <DetailCard target={d.detail} onClose={actions.closeDetail} />}
      {d.contactOpen && <ContactPanel onClose={actions.closeContact} />}
    </div>
  );
}
