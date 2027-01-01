// Original vector scenery, drawn at a fixed horizon for the widescreen launch tile.
export default function Landscape() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1400 450"
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <linearGradient id="sky" x2="0" y2="1">
          <stop stopColor="#4d1c2a" />
          <stop offset=".45" stopColor="#b02c39" />
          <stop offset=".75" stopColor="#e27660" />
          <stop offset="1" stopColor="#dbb5a1" />
        </linearGradient>
        <linearGradient id="lake" x2="0" y2="1">
          <stop stopColor="#d7ab96" />
          <stop offset=".38" stopColor="#be5b51" />
          <stop offset="1" stopColor="#aa1330" />
        </linearGradient>
        <linearGradient id="fade">
          <stop stopColor="#241f23" />
          <stop offset=".26" stopColor="#241f23f2" />
          <stop offset=".56" stopColor="#241f2320" />
          <stop offset="1" stopColor="#241f2300" />
        </linearGradient>
        <path
          id="pine"
          d="M0 0L-8 24 -4 22 -15 44 -9 42 -21 65 -15 63 -27 90 -4 86 -4 100 4 100 4 86 27 90 15 63 21 65 9 42 15 44 4 22 8 24Z"
        />
      </defs>
      <path fill="url(#sky)" d="M0 0h1400v450H0z" />
      {Array.from({ length: 115 }, (_, i) => (
        <circle
          key={i}
          fill="#ffefce"
          opacity={0.3 + (i % 5) * 0.14}
          cx={(i * 1439) % 1400}
          cy={(i * i * 23) % 176}
          r={i % 4 === 0 ? 1.5 : 0.8}
        />
      ))}
      <g fill="#e6c9b4">
        {[140, 116, 92, 73].map((r) => (
          <circle
            key={r}
            cx="1005"
            cy="164"
            r={r}
            opacity={r === 73 ? 1 : 0.09}
          />
        ))}
      </g>
      <path
        stroke="#ffecd7"
        strokeWidth="2"
        d="M815 50l-85 30m110-30-48 17"
        opacity=".65"
      />
      <path
        fill="#ffc3a8"
        opacity=".55"
        d="M835 174l73-5 13-4 142 9zm209-41 134-9 91 10zM615 134l114-11 19 6 85 5z"
      />
      <path
        fill="#f58378"
        d="M400 280l205-96 68 19 145-81 84 76 56 33 33-12 37 8 185-102 185 142v92H400z"
      />
      <path
        fill="#ffdfcb"
        d="M770 149l48-27 84 76-60-33 2 12-26-26-30 13 11-22zm304 55 139-79-28 32-28-2-24 28-6-3z"
      />
      <path
        fill="#c83748"
        d="M310 200l197-64 121 88 124-49 88 59 53 7 60 49 50-20 77-19 110-78 42 30 168-79v202H310z"
      />
      <path
        fill="#9f243b"
        d="M500 130l130 51 133 92 49 6 30 19 96 13 115-11 103-53 90-30 155-91v208H500z"
      />
      <path fill="url(#lake)" d="M602 310H1400V450H602z" />
      {Array.from({ length: 48 }, (_, i) => (
        <rect
          key={i}
          x={945 + ((i * 19) % 114)}
          y={310 + ((i * 31) % 130)}
          width={6 + (i % 6) * 7}
          height="2"
          opacity=".55"
          fill="#ffe2c3"
        />
      ))}
      <path
        fill="#65152d"
        d="M0 175L589 206 734 287 875 328H0zM1400 244L1214 263 1120 311 1058 322H1400z"
      />
      {Array.from({ length: 76 }, (_, i) => (
        <use
          key={i}
          href="#pine"
          fill="#65152d"
          transform={
            "translate(" +
            (1100 + i * 4) +
            " " +
            (308 - i * 0.93 - 10 * Math.sin(i * 0.41) - (i % 7) * 2) +
            ") scale(" +
            (0.16 + (i % 7) * 0.03) +
            ")"
          }
        />
      ))}
      <path
        fill="#4c1427"
        d="M0 344l746-15 95 37 88 15-141 9 77 20 129 25 36 15H0zm1400-96-96 25-95 77-90 18 135 7-120 31-72 44h338z"
      />
      <g
        transform="translate(1178 158)"
        stroke="#321322"
        strokeWidth="6"
        fill="none"
      >
        <path d="M-22 44l-13 107M21 44l12 95M-25 65l52 59m-55 0 51-59M-43 44h86M-42 28v15h84V28M0 0v-49" />
        <path fill="#e6c4a4" d="M-30 5h60v34h-60z" />
        <path fill="#321322" d="M-42 5L0-17 42 5Z" />
        <path d="M-11 4v35M12 4v35" />
        <circle cy="-49" r="4" fill="#ff9464" stroke="none" />
      </g>
      {Array.from({ length: 55 }, (_, i) => (
        <use
          key={i}
          href="#pine"
          fill="#2e1421"
          transform={
            "translate(" +
            (i % 2 ? 1405 - i * 5 : 515 + i * 5) +
            " " +
            (60 + i * 6 + (i % 9) * 10) +
            ") scale(" +
            (4 - i * 0.061) +
            ")"
          }
        />
      ))}
      <path fill="url(#fade)" d="M0 0h1400v450H0z" />
    </svg>
  );
}
