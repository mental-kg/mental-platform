export function LessonCompletionArt() {
  return (
    <svg
      className="lesson-completion-art"
      viewBox="0 0 200 180"
      fill="none"
      aria-hidden="true"
    >
      <circle
        className="lesson-completion-art__disc"
        cx="100"
        cy="90"
        r="61"
        fill="var(--success)"
      />
      <path
        className="lesson-completion-art__check"
        d="m68 90 22 22 44-46"
        stroke="white"
        strokeWidth="11"
        strokeLinecap="round"
        strokeLinejoin="round"
        pathLength="1"
      />
      <g className="lesson-completion-art__sparks" fill="#F9DF51">
        <path d="m161 25 4 11 11 4-11 4-4 11-4-11-11-4 11-4ZM34 122l3 8 8 3-8 3-3 8-3-8-8-3 8-3ZM160 135l3 8 8 3-8 3-3 8-3-8-8-3 8-3Z" />
        <circle cx="38" cy="36" r="4" />
      </g>
      <g
        className="lesson-completion-art__confetti"
        strokeWidth="5"
        strokeLinecap="round"
      >
        <path d="m22 72 5 3m145 32 7 4" stroke="var(--primary)" />
        <path d="m66 12 2 7m61 145 2 8" stroke="#F9DF51" />
        <path d="m17 103 7-2m150-34 7-3" stroke="var(--success)" />
      </g>
    </svg>
  );
}
