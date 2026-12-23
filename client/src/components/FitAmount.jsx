import { useLayoutEffect, useRef } from 'react';

// Shrinks a money value until it fits its box; very large values wrap.
export default function FitAmount({ children, className = '', min = 11 }) {
  const boxRef = useRef(null);
  const textRef = useRef(null);

  useLayoutEffect(() => {
    const box = boxRef.current;
    const text = textRef.current;
    if (!box || !text) return undefined;

    let lastWidth = -1;

    const fit = () => {
      lastWidth = box.clientWidth;
      text.style.fontSize = '';
      text.style.whiteSpace = 'nowrap';
      if (!lastWidth || text.offsetWidth <= lastWidth) return;

      const base = parseFloat(getComputedStyle(text).fontSize);
      const size = Math.max(min, Math.floor((base * lastWidth) / text.offsetWidth));
      text.style.fontSize = `${size}px`;
      if (text.offsetWidth > lastWidth) text.style.whiteSpace = 'normal';
    };

    fit();

    const observer = new ResizeObserver(() => {
      if (box.clientWidth !== lastWidth) fit();
    });
    observer.observe(box);
    return () => observer.disconnect();
  }, [children, min]);

  return (
    <span ref={boxRef} className={`fit-amount ${className}`}>
      <span ref={textRef}>{children}</span>
    </span>
  );
}
