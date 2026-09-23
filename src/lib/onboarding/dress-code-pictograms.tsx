import type { SVGProps } from "react";

type PictogramProps = SVGProps<SVGSVGElement>;

function Frame({ children, ...props }: PictogramProps) {
  return <svg viewBox="0 0 32 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>{children}</svg>;
}

/** A long dress and tailored jacket, drawn specifically for formal attire. */
export function FormalAttirePictogram(props: PictogramProps) {
  return <Frame {...props}><path d="M7 3.5 5.3 7l1.6 2.2-2.5 10.3h8.2L10 9.2 11.7 7 10 3.5" /><path d="M8.5 3.5v4" /><path d="m19 5 3-2 3 2 2 5-2.2 1.2-.8-2.3v10.4h-5V9.1l-.8 2.3L16 10l3-5Z" /><path d="m22 3 1 2 1-2" /></Frame>;
}

/** A shorter dress and open blazer communicate polished but flexible. */
export function SemiFormalAttirePictogram(props: PictogramProps) {
  return <Frame {...props}><path d="m7 4-1.8 3 1.5 2.1-1.7 7.9h7.9l-1.8-7.9L12.8 7 11 4" /><path d="M9 4v3" /><path d="m19 5 3-2 3 2 1.7 4.5-2 1.2-.7-2.1v8.9h-5.8V8.6l-.7 2.1-2-1.2L19 5Z" /><path d="m21 6 2 3 2-3" /></Frame>;
}

/** An open-collar shirt with a loafer keeps smart casual recognizable. */
export function SmartCasualAttirePictogram(props: PictogramProps) {
  return <Frame {...props}><path d="m7 4-2 3 1.6 2.2L7.4 7v10.5h8.2V7l.8 2.2L18 7l-2-3-2.7 1.4L11.5 4 9.7 5.4 7 4Z" /><path d="m9.7 5.4 1.8 2.3 1.8-2.3" /><path d="M18.5 16.5h4l1.8 1.5 3.2 1.2v1.3H18.5z" /><path d="M20 16.5v-1.2h2.5v1.2" /></Frame>;
}

/** Two relaxed garments on a rail communicate that guests may choose freely. */
export function FreeAttirePictogram(props: PictogramProps) {
  return <Frame {...props}><path d="M5 5h22" /><path d="m9 5 2.5 3L14 5" /><path d="m18 5 2.5 3L23 5" /><path d="m8 9-2 3 1.7 1.2.8-1.8v7.1h6V11.4l.8 1.8L17 12l-2-3-3.5 1.4L8 9Z" /><path d="m19 9-2 3 1.6 1.2.9-1.8v7.1h5.7v-7.1l.8 1.8 1.7-1.2-2-3-3.5 1.4L19 9Z" /></Frame>;
}
