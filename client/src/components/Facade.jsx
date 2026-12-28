// The same address always lights the same windows, so each company has its own pattern.
function isLit(seed, index) {
  let hash = 2166136261;
  for (const char of `${seed}:${index}`) {
    hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  }
  hash = Math.imul(hash ^ (hash >>> 15), 2246822507);
  return ((hash ^ (hash >>> 13)) >>> 0) % 100 < 42;
}

function Windows({ seed, count, intro = false }) {
  return Array.from({ length: count }, (_, i) => {
    const lit = isLit(seed, i);
    return (
      <span
        key={i}
        className={`arch aspect-[3/5] ${lit ? 'arch-lit' : ''} ${lit && intro ? 'arch-intro' : ''}`}
        style={lit && intro ? { animationDelay: `${200 + ((i * 7) % 24) * 45}ms` } : undefined}
      />
    );
  });
}

export function BuildingMark({ seed, className = '' }) {
  return (
    <span aria-hidden="true" className={`grid grid-cols-3 gap-[3px] ${className}`}>
      <Windows seed={seed} count={6} />
    </span>
  );
}

// The large coloured front used on the sign-in, signup and branding pages.
export default function Facade({ name, address, seed, intro = false, className = '' }) {
  const longestWord = Math.max(5, ...name.split(/\s+/).map((word) => word.length));

  return (
    <div className={`flex flex-col overflow-hidden bg-brand text-on-brand ${className}`}>
      <div className="@container px-6 pt-6 sm:px-10 sm:pt-10">
        <p className="sign" style={{ fontSize: `clamp(1.75rem, ${118 / longestWord}cqw, 7.5rem)` }}>
          {name}
        </p>
        <p className="mt-3 break-all text-base font-medium sm:text-lg">{address}</p>
      </div>
      <div
        aria-hidden="true"
        className="mt-6 grid min-h-0 flex-1 grid-cols-8 content-start gap-2 overflow-hidden px-6 sm:mt-10 sm:gap-3 sm:px-10"
      >
        <Windows seed={seed} count={64} intro={intro} />
      </div>
    </div>
  );
}
