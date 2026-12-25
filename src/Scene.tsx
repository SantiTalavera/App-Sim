// Ilustración de referencia, sin fotos ni ubicaciones reales.
export function Scene({ type }: { type: string }) {
  const tower = ["Departamento", "Oficina", "Local"].includes(type);
  const lot = type === "Terreno";
  return (
    <svg
      className="scene"
      viewBox="0 0 460 152"
      aria-hidden="true"
      preserveAspectRatio="xMidYMax slice"
    >
      <rect width="460" height="152" fill={tower ? "#d7e9ed" : "#f5dfc6"} />
      <circle cx="349" cy="56" r="32" fill="#fff2c3" />
      <path
        d="M52 44h76q-1-9-17-8c-3-19-31-18-34-4q-18-2-25 12m310 28h75q-5-9-19-8c-6-13-26-13-33 0q-17-1-23 8"
        fill="#fff"
        opacity=".8"
      />
      <path fill="#a7c5bd" d="M0 90l35-13 41 14 63-9 99 23 63-4 159-20v71H0z" />
      {Array.from({ length: 18 }, (_, i) => (
        <rect
          key={i}
          x={i * 29 - 7}
          y={84 + ((i * 11) % 25)}
          width={23 + (i % 7)}
          height="75"
          fill={i % 2 ? "#90b4ab" : "#b1cac0"}
        />
      ))}
      <path d="M0 133q90-30 195-1t265-12v32H0z" fill="#79a189" />
      {tower ? (
        <g>
          <path d="M144 151V32l82-15 55 20v114" fill="#fdf1d8" />
          <path d="M226 17l55 20v114h-55" fill="#c9845a" />
          <path d="M241 42h66v109h-66z" fill="#e4b188" />
          <path d="M135 39l97-18 6 130H135z" fill="#f9e4bf" />
          {[0, 1, 2, 3].map((i) => (
            <g key={i} transform={"translate(0 " + i * 30 + ")"}>
              <path d="M149 45l74-10v20l-74 8z" fill="#305768" />
              <path d="M173 41v22m27-25v21" stroke="#fae2bf" strokeWidth="4" />
              <path d="M127 60l111-10v6L127 67z" fill="#fff7e6" />
              <path
                d="M127 60V50l109-12v12m-82 8V47m34 8V44m30 9V41"
                fill="none"
                stroke="#724e40"
                strokeWidth="1.2"
              />
              <rect x="251" y="51" width="17" height="18" fill="#465f65" />
              <rect x="275" y="51" width="17" height="18" fill="#486570" />
            </g>
          ))}
        </g>
      ) : lot ? (
        <g>
          <path d="M0 125l150-16 310 26v17H0" fill="#b5bf77" />
          <path
            d="M70 147l240-35 134 32M115 113l164 39"
            stroke="#fdf6d9"
            strokeWidth="3"
            fill="none"
          />
        </g>
      ) : (
        <g>
          <path d="M102 149V93l63-46 75 50v52" fill="#fff4d9" />
          <rect x="220" y="83" width="122" height="68" fill="#dc9b6e" />
          <path d="M88 98l77-58h107l84 51H228l-63-41-66 52" fill="#375456" />
          <path
            d="M125 115h49v33h-49zm66-13h24v49h-24zm54-3h71v33h-71z"
            fill="#294957"
          />
          <path
            d="M149 115v35m120-52v36m23-36v36"
            stroke="#f8e0bd"
            strokeWidth="4"
          />
        </g>
      )}
      {[33, 76, 112, 327, 388, 435].map((x, i) => (
        <g
          key={x}
          transform={
            "translate(" + x + " 146) scale(" + (0.73 + (i % 3) * 0.23) + ")"
          }
        >
          <ellipse
            cy="-43"
            rx={i % 2 ? 16 : 24}
            ry={i % 2 ? 44 : 29}
            fill={["#3f7d69", "#256858", "#659979"][i % 3]}
          />
          <path
            d="M0 3v-63m0 36l-10-16m10 8l9-16"
            stroke="#224f48"
            strokeWidth="3"
            fill="none"
          />
        </g>
      ))}
      <path
        d="M0 150v-24q15-18 32-1 24-9 35 8 28-7 42 6 31-33 58 9h134q16-25 35-9 23-21 39-9 20-28 45-7 20-16 40-5v34H0"
        fill="#2c6553"
      />
    </svg>
  );
}
