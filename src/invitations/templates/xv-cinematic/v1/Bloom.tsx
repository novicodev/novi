/** Authored line-art iris. Decorative, local to this composition. */
export function Bloom({ className }: { className?: string }) {
  return <svg className={className} viewBox="0 0 260 480" fill="none" aria-hidden="true" focusable="false">
    <g stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round">
      <path d="M124 470C145 365 113 286 137 195M126 420C73 363 38 347 23 286C84 304 120 357 126 420ZM133 354C151 303 198 275 235 218C221 306 179 337 133 354Z" />
      <g className="iris-petals">
        <path d="M137 195C114 166 82 156 59 134C25 102 44 76 69 83C91 89 108 135 137 195ZM137 195C138 145 104 90 123 54C144 9 169 40 166 74C162 111 143 148 137 195Z" />
        <path d="M137 195C166 163 185 124 218 115C255 104 258 131 229 150C195 172 162 172 137 195ZM137 195C106 179 75 182 59 204C46 227 83 249 108 232C125 222 132 206 137 195Z" />
        <path d="M137 195C158 178 191 179 208 199C226 221 201 247 177 234C157 224 148 206 137 195ZM137 195C114 217 113 242 133 265C158 242 158 218 137 195Z" />
        <path d="M139 180C133 149 127 127 133 100M125 184C101 159 81 149 69 126M150 188C172 168 189 156 212 143M136 211L132 243" opacity=".55" />
      </g>
    </g>
  </svg>;
}
