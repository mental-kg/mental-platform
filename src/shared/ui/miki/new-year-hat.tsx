// Новогодняя шапка Мики (та же, что на лендинге mental.kg). Координаты — в системе тела Мики
// (viewBox 0 0 1254 1254, верх тела на y=255). Показывается только с 1 декабря по 14 января по Бишкеку.
export function isNewYearSeason(now = new Date()) {
  const bishkek = new Date(now.getTime() + (6 * 60 + now.getTimezoneOffset()) * 60_000);
  const month = bishkek.getMonth();
  return month === 11 || (month === 0 && bishkek.getDate() <= 14);
}

export function SantaHat() {
  return (
    <g className="santa-hat" transform="rotate(-9 627 262)" aria-hidden="true">
      {/* колпак: свисает вправо и сужается к кончику */}
      <path
        fill="#E0393E"
        d="M 410 272 C 420 140 530 50 670 46 C 800 42 900 110 960 210 C 990 262 1006 302 1014 342 C 986 318 956 290 926 262 C 896 236 870 232 850 252 L 852 272 Z"
      />
      {/* складка у кончика */}
      <path fill="#B8282F" d="M 926 262 C 956 290 986 318 1014 342 C 994 300 968 262 944 236 C 936 246 930 254 926 262 Z" />
      {/* меховой отворот */}
      <rect x="388" y="232" width="482" height="92" rx="46" fill="#FFFFFF" stroke="#D3E6F0" strokeWidth="9" />
      {/* помпон на кончике */}
      <circle cx="1016" cy="346" r="64" fill="#FFFFFF" stroke="#BFD8E6" strokeWidth="14" />
      <circle cx="1034" cy="366" r="26" fill="#E6F2F8" />
    </g>
  );
}
