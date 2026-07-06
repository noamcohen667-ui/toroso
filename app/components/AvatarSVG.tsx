'use client';

// ─────────────────────────────────────────────────────────────────────────
// TOROSO — SVG Avatar System
// Illustrated bull 🐂 / bear 🐻 character with layered clothing
// viewBox: 200 × 320  (characters fill the canvas, clothing overlays on top)
// ─────────────────────────────────────────────────────────────────────────

export interface AvatarItem {
  id: string; name: string; name_he: string;
  category: 'hat'|'jacket'|'accessory'|'background'|'shoes';
  rarity: 'common'|'rare'|'epic'|'legendary';
  emoji: string;
}
export interface OwnedItem {
  item_id: string; source: string; earned_at: string;
  avatar_items: AvatarItem;
}
export interface UserAvatar {
  user_id: string; gender: 'bull'|'bear'; setup_done: boolean;
  equipped_hat?: string|null; equipped_jacket?: string|null;
  equipped_accessory?: string|null; equipped_background?: string|null;
  equipped_shoes?: string|null;
}

export const RARITY_COLOR: Record<string,string> = {
  common:'#9090A8', rare:'#4EA8DE', epic:'#A855F7', legendary:'#FFD700',
};
export const RARITY_BG: Record<string,string> = {
  common:'rgba(144,144,168,0.12)', rare:'rgba(78,168,222,0.12)',
  epic:'rgba(168,85,247,0.12)',    legendary:'rgba(255,215,0,0.12)',
};

// ─── Helpers ──────────────────────────────────────────────────────────────
function getItem(cat: string, avatar: UserAvatar|null, items: OwnedItem[]): AvatarItem|null {
  if (!avatar) return null;
  const id = avatar[`equipped_${cat}` as keyof UserAvatar] as string|null|undefined;
  if (!id) return null;
  return items.find(i => i.item_id === id)?.avatar_items ?? null;
}

// ─── Legendary sparkle overlay ───────────────────────────────────────────
function LegendarySparkles({ cx, cy }: { cx: number; cy: number }) {
  const sparks = [
    { dx: -22, dy: -14, delay: '0s',    r: 4.5 },
    { dx:  24, dy: -18, delay: '0.6s',  r: 3.5 },
    { dx: -10, dy:  20, delay: '1.2s',  r: 3   },
    { dx:  26, dy:  12, delay: '0.3s',  r: 4   },
    { dx:   2, dy: -26, delay: '0.9s',  r: 3.5 },
    { dx: -28, dy:   4, delay: '1.5s',  r: 3   },
    { dx:  14, dy:  26, delay: '0.5s',  r: 3   },
  ];
  return (
    <g>
      {sparks.map((s, i) => {
        const r = s.r;
        const star = `M0,${-r} L${r*0.22},${-r*0.22} L${r},0 L${r*0.22},${r*0.22} L0,${r} L${-r*0.22},${r*0.22} L${-r},0 L${-r*0.22},${-r*0.22} Z`;
        return (
          <g key={i} transform={`translate(${cx + s.dx},${cy + s.dy})`}>
            <path d={star} fill="#FFE044">
              <animate attributeName="opacity" values="0;1;0" dur="1.8s" repeatCount="indefinite" begin={s.delay}/>
              <animateTransform attributeName="transform" type="scale" values="0.2;1.3;0.2" dur="1.8s" repeatCount="indefinite" begin={s.delay} additive="sum"/>
            </path>
          </g>
        );
      })}
      {/* Golden glow ring */}
      <circle cx={cx} cy={cy} r="38" fill="none" stroke="#FFD700" strokeWidth="2.5" opacity="0.18">
        <animate attributeName="opacity" values="0.08;0.28;0.08" dur="2.4s" repeatCount="indefinite"/>
        <animate attributeName="r" values="34;44;34" dur="2.4s" repeatCount="indefinite"/>
      </circle>
    </g>
  );
}

// ─── Background Layer ─────────────────────────────────────────────────────
function BgLayer({ item }: { item: AvatarItem|null }) {
  switch (item?.id) {
    case 'bg-c-1': return (// Nature
      <g>
        <rect width="200" height="320" fill="#162816" rx="16"/>
        <ellipse cx="100" cy="52" rx="55" ry="55" fill="#FFE87C" opacity="0.12"/>
        <circle cx="28" cy="278" r="42" fill="#1e4a14"/>
        <circle cx="58" cy="292" r="30" fill="#285a1c"/>
        <circle cx="170" cy="296" r="36" fill="#1e4a14"/>
        <rect x="20" y="252" width="9" height="52" fill="#3e2408"/>
        <rect x="163" y="260" width="9" height="48" fill="#3e2408"/>
        <ellipse cx="100" cy="64" rx="30" ry="20" fill="#a0d080" opacity="0.08"/>
      </g>);
    case 'bg-c-2': return (// Sky
      <g>
        <rect width="200" height="320" fill="#1040789" rx="16"/>
        <rect width="200" height="320" fill="#10407a" rx="16"/>
        <circle cx="28" cy="38" r="30" fill="#FFE87C" opacity="0.65"/>
        <circle cx="22" cy="32" r="24" fill="#FFD040" opacity="0.5"/>
        <ellipse cx="90" cy="58" rx="28" ry="14" fill="white" opacity="0.35"/>
        <ellipse cx="155" cy="44" rx="22" ry="12" fill="white" opacity="0.28"/>
        <ellipse cx="120" cy="68" rx="16" ry="8" fill="white" opacity="0.2"/>
        <rect x="0" y="280" width="200" height="40" fill="#0a2050" opacity="0.5" rx="16"/>
      </g>);
    case 'bg-r-1': return (// City
      <g>
        <rect width="200" height="320" fill="#12121e" rx="16"/>
        <rect x="0" y="162" width="28" height="158" fill="#1e1e2e"/>
        <rect x="24" y="132" width="36" height="188" fill="#181828"/>
        <rect x="56" y="172" width="24" height="148" fill="#1e1e2e"/>
        <rect x="140" y="148" width="34" height="172" fill="#181828"/>
        <rect x="170" y="166" width="30" height="154" fill="#1e1e2e"/>
        {[0,1,2,3,4].flatMap(r=>[0,1].map(c=>(
          <rect key={`${r}-${c}`} x={27+c*16} y={137+r*22} width={8} height={12} rx="1" fill="#FFE044" opacity={0.5+r*0.08}/>
        )))}
        {[0,1,2].flatMap(r=>[0,1].map(c=>(
          <rect key={`a${r}-${c}`} x={143+c*14} y={153+r*22} width={7} height={11} rx="1" fill="#FFE044" opacity={0.5}/>
        )))}
      </g>);
    case 'bg-r-2': return (// Night City
      <g>
        <rect width="200" height="320" fill="#05050f" rx="16"/>
        <rect x="0" y="152" width="26" height="168" fill="#10102a"/>
        <rect x="22" y="122" width="36" height="198" fill="#0e0e22"/>
        <rect x="143" y="137" width="33" height="183" fill="#0e0e22"/>
        <rect x="171" y="157" width="29" height="163" fill="#10102a"/>
        {[[30,126],[30,148],[30,170],[43,126],[43,148],[43,170],[44,130],[45,152]].map(([x,y],i)=>(
          <rect key={i} x={x} y={y} width={6} height={10} rx="1" fill="#9EE0FF" opacity={0.4+i%3*0.1}/>
        ))}
        {[15,55,88,128,162,185].map((x,i) => (
          <circle key={i} cx={x} cy={8+i%4*7} r="1.5" fill="white" opacity="0.6"/>
        ))}
        <path d="M 8 244 L 40 222 L 68 236 L 100 202 L 130 216 L 162 192 L 192 207" stroke="#7EF658" strokeWidth="1.8" fill="none" opacity="0.35"/>
      </g>);
    case 'bg-e-1': return (// Wall Street
      <g>
        <rect width="200" height="320" fill="#040410" rx="16"/>
        {[0,18,40,62,140,158,177].map((x,i) => (
          <rect key={i} x={x} y={78+i%3*25} width={i<4?20:18} height={320} fill={i%2===0?'#10102a':'#0c0c20'}/>
        ))}
        {Array.from({length:18},(_,i) => (
          <rect key={i} x={3+(i%3)*16} y={83+(Math.floor(i/3))*22} width={8} height={12} rx="1" fill="#FFE044" opacity={0.25+i%2*0.2}/>
        ))}
        <path d="M 5 244 L 35 218 L 63 232 L 95 198 L 125 212 L 158 188 L 195 202" stroke="#7EF658" strokeWidth="2.5" fill="none"/>
        <path d="M 5 244 L 35 218 L 63 232 L 95 198 L 125 212 L 158 188 L 195 202 L 195 320 L 5 320 Z" fill="#7EF658" opacity="0.05"/>
        <text x="100" y="314" textAnchor="middle" fontSize="11" fill="#FFD700" fontFamily="monospace" opacity="0.8">NYSE</text>
      </g>);
    case 'bg-e-2': return (// Trading Floor
      <g>
        <rect width="200" height="320" fill="#0a0e04" rx="16"/>
        <path d="M 8 262 L 38 234 L 68 250 L 98 210 L 128 240 L 158 218 L 192 232" stroke="#7EF658" strokeWidth="2.5" fill="none"/>
        <path d="M 8 262 L 38 234 L 68 250 L 98 210 L 128 240 L 158 218 L 192 232 L 192 320 L 8 320 Z" fill="#7EF658" opacity="0.07"/>
        <path d="M 8 290 L 35 275 L 65 282 L 95 262 L 125 272 L 155 254 L 188 268" stroke="#FF4D6D" strokeWidth="1.5" fill="none" opacity="0.4"/>
        {[['AAPL','+2.1%','#7EF658'],['TSLA','-1.4%','#FF4D6D'],['NVDA','+4.2%','#7EF658'],['SPY','+0.8%','#7EF658']].map(([sym,chg,col],i) => (
          <g key={i}>
            <text x="8" y={34+i*26} fontSize="8" fill="white" fontFamily="monospace" opacity="0.7">{sym}</text>
            <text x="48" y={34+i*26} fontSize="8" fill={col} fontFamily="monospace">{chg}</text>
          </g>
        ))}
      </g>);
    case 'bg-l-1': return (// Private Jet
      <g>
        <rect width="200" height="320" fill="#020210" rx="16"/>
        {[...Array(22)].map((_,i) => (
          <circle key={i} cx={8+i*9} cy={12+(i*13)%25} r="1.3" fill="white" opacity={0.4+i%3*0.15}/>
        ))}
        <ellipse cx="28" cy="30" rx="18" ry="18" fill="#FFE87C" opacity="0.1"/>
        <ellipse cx="100" cy="192" rx="72" ry="55" fill="none" stroke="#3A70A8" strokeWidth="2.5" opacity="0.35"/>
        <ellipse cx="100" cy="192" rx="66" ry="50" fill="#0a1830" opacity="0.3"/>
        <text x="157" y="46" fontSize="22">🌙</text>
        {[[10,88],[183,72],[42,60],[178,105]].map(([x,y],i) => (
          <text key={i} x={x} y={y} fontSize={8+i%2*2} fill="white" opacity="0.5">✦</text>
        ))}
        <text x="100" y="298" textAnchor="middle" fontSize="10" fill="#4A8AC4" fontFamily="monospace" opacity="0.7">35,000 ft · ✈</text>
      </g>);
    case 'bg-l-2': return (// Penthouse
      <g>
        <rect width="200" height="320" fill="#080818" rx="16"/>
        {[0,178].map((x,i) => <rect key={i} x={x} y={90} width={22} height={230} fill="#12122a"/>)}
        {[14,38,70,112,142,168].map((x,i) => (
          <rect key={i} x={x} y={88+i%3*25} width={22} height={232-i*5} fill="#0e0e24"/>
        ))}
        {[[28,95],[28,117],[28,139],[38,106],[38,128]].map(([x,y],i)=>(
          <rect key={i} x={x} y={y} width={6} height={10} rx="1" fill="#FFE044" opacity="0.4"/>
        ))}
        <ellipse cx="100" cy="284" rx="58" ry="20" fill="#0a2a4a" opacity="0.8"/>
        <ellipse cx="100" cy="280" rx="54" ry="16" fill="#1a4a6a" opacity="0.45"/>
        <rect x="36" y="258" width="128" height="3" rx="1" fill="#FFD700" opacity="0.25"/>
        {[[12,28],[187,44],[100,20]].map(([x,y],i) => (
          <text key={i} x={x} y={y} fontSize={8+i%2*3} fill="white" opacity="0.45">✦</text>
        ))}
      </g>);
    default: return <rect width="200" height="320" fill="#1a1a2e" rx="16"/>;
  }
}

// ─── Bull character ───────────────────────────────────────────────────────
const bullLower = (
  <g>
    {/* Left leg */}
    <path d="M 64 230 Q 62 275 60 284 Q 66 295 80 293 Q 94 295 94 284 L 96 230 Z" fill="#8B5432"/>
    {/* Right leg */}
    <path d="M 104 230 L 104 284 Q 106 295 120 293 Q 134 295 138 284 Q 138 275 136 230 Z" fill="#8B5432"/>
    {/* Knee highlights */}
    <ellipse cx="80" cy="252" rx="12" ry="8" fill="#A06844" opacity="0.35"/>
    <ellipse cx="120" cy="252" rx="12" ry="8" fill="#A06844" opacity="0.35"/>
    {/* Hooves */}
    <ellipse cx="78" cy="291" rx="22" ry="10" fill="#5a3010"/>
    <ellipse cx="122" cy="291" rx="22" ry="10" fill="#5a3010"/>
    <ellipse cx="78" cy="288" rx="16" ry="6" fill="#6a3a18" opacity="0.55"/>
    <ellipse cx="122" cy="288" rx="16" ry="6" fill="#6a3a18" opacity="0.55"/>
  </g>
);

const bullUpper = (
  <g>
    {/* Left upper arm */}
    <path d="M 14 138 Q 8 168 12 208 Q 20 220 38 218 Q 50 214 50 200 L 52 138 Q 38 128 22 132 Z" fill="#9B6040"/>
    {/* Right upper arm */}
    <path d="M 148 138 L 150 200 Q 150 214 162 218 Q 180 220 188 208 Q 192 168 186 138 Q 172 128 158 132 Z" fill="#9B6040"/>
    {/* Fists */}
    <ellipse cx="31" cy="218" rx="18" ry="14" fill="#8B5030"/>
    <ellipse cx="169" cy="218" rx="18" ry="14" fill="#8B5030"/>
    {/* Torso */}
    <path d="M 46 128 Q 40 162 42 238 L 158 238 Q 160 162 154 128 Q 128 115 100 115 Q 72 115 46 128 Z" fill="#A06848"/>
    {/* Belly lighter patch */}
    <ellipse cx="100" cy="182" rx="38" ry="48" fill="#B87850" opacity="0.65"/>
    {/* Muscle lines */}
    <path d="M 58 150 Q 78 144 98 150" fill="none" stroke="#8a4e30" strokeWidth="1.8" opacity="0.3"/>
    <path d="M 102 150 Q 122 144 142 150" fill="none" stroke="#8a4e30" strokeWidth="1.8" opacity="0.3"/>
    {/* Neck */}
    <path d="M 83 116 Q 83 132 100 134 Q 117 132 117 116 Q 108 110 100 110 Q 92 110 83 116 Z" fill="#A06848"/>
  </g>
);

const bullHead = (
  <g>
    {/* Horns (behind head) */}
    <path d="M 63 62 Q 33 12 58 26" stroke="#C8A020" strokeWidth="11" fill="none" strokeLinecap="round"/>
    <path d="M 137 62 Q 167 12 142 26" stroke="#C8A020" strokeWidth="11" fill="none" strokeLinecap="round"/>
    {/* Horn shine */}
    <path d="M 58 56 Q 43 24 52 22" stroke="#F0D040" strokeWidth="4" fill="none" strokeLinecap="round" opacity="0.5"/>
    <path d="M 142 56 Q 157 24 148 22" stroke="#F0D040" strokeWidth="4" fill="none" strokeLinecap="round" opacity="0.5"/>
    <circle cx="50" cy="20" r="6" fill="#DAB520"/>
    <circle cx="150" cy="20" r="6" fill="#DAB520"/>
    {/* Ears */}
    <ellipse cx="57" cy="72" rx="14" ry="19" fill="#9B7050"/>
    <ellipse cx="143" cy="72" rx="14" ry="19" fill="#9B7050"/>
    <ellipse cx="57" cy="72" rx="8" ry="12" fill="#C09070"/>
    <ellipse cx="143" cy="72" rx="8" ry="12" fill="#C09070"/>
    {/* Head */}
    <ellipse cx="100" cy="80" rx="47" ry="53" fill="#A87850"/>
    {/* Head highlight */}
    <ellipse cx="87" cy="60" rx="22" ry="20" fill="white" opacity="0.07"/>
    {/* Muzzle */}
    <ellipse cx="100" cy="105" rx="29" ry="23" fill="#C09068"/>
    {/* Nose ring */}
    <ellipse cx="100" cy="108" rx="11" ry="6.5" fill="none" stroke="#D8D8D8" strokeWidth="3.5"/>
    <ellipse cx="100" cy="108" rx="11" ry="6.5" fill="none" stroke="#a8a8a8" strokeWidth="1" opacity="0.4"/>
    {/* Nostrils */}
    <ellipse cx="91" cy="111" rx="5" ry="4.5" fill="#8A4A20"/>
    <ellipse cx="109" cy="111" rx="5" ry="4.5" fill="#8A4A20"/>
    {/* Eyes */}
    <circle cx="82" cy="74" r="11" fill="white"/>
    <circle cx="118" cy="74" r="11" fill="white"/>
    <circle cx="84" cy="74" r="7" fill="#1a1a1a"/>
    <circle cx="120" cy="74" r="7" fill="#1a1a1a"/>
    <circle cx="86" cy="72" r="3" fill="white"/>
    <circle cx="122" cy="72" r="3" fill="white"/>
    <circle cx="87.5" cy="73.5" r="1.3" fill="white"/>
    <circle cx="123.5" cy="73.5" r="1.3" fill="white"/>
    {/* Eyebrows (confident) */}
    <path d="M 73 64 Q 83 58 92 64" stroke="#6B3810" strokeWidth="3.5" fill="none" strokeLinecap="round"/>
    <path d="M 108 64 Q 117 58 127 64" stroke="#6B3810" strokeWidth="3.5" fill="none" strokeLinecap="round"/>
  </g>
);

// ─── Bear character ───────────────────────────────────────────────────────
const bearLower = (
  <g>
    {/* Left leg */}
    <path d="M 62 230 Q 58 275 56 285 Q 62 296 79 294 Q 94 296 96 284 L 96 230 Z" fill="#5C3C28"/>
    {/* Right leg */}
    <path d="M 104 230 L 104 284 Q 106 296 121 294 Q 138 296 142 285 Q 142 275 138 230 Z" fill="#5C3C28"/>
    {/* Knees */}
    <ellipse cx="79" cy="252" rx="13" ry="9" fill="#7A5038" opacity="0.35"/>
    <ellipse cx="121" cy="252" rx="13" ry="9" fill="#7A5038" opacity="0.35"/>
    {/* Paws */}
    <ellipse cx="77" cy="293" rx="24" ry="12" fill="#2A1808"/>
    <ellipse cx="123" cy="293" rx="24" ry="12" fill="#2A1808"/>
    {/* Paw pads */}
    {[-7,-2,3,8].map((dx,i)=>(
      <circle key={i} cx={77+dx} cy={287} r={i===0||i===3?2.5:2.8} fill="#1a1008"/>
    ))}
    {[-7,-2,3,8].map((dx,i)=>(
      <circle key={i} cx={123+dx} cy={287} r={i===0||i===3?2.5:2.8} fill="#1a1008"/>
    ))}
  </g>
);

const bearUpper = (
  <g>
    {/* Left arm */}
    <path d="M 10 136 Q 4 170 8 212 Q 16 224 36 222 Q 50 216 52 202 L 54 136 Q 38 126 22 130 Z" fill="#5C3C28"/>
    {/* Right arm */}
    <path d="M 146 136 L 148 202 Q 148 216 162 222 Q 182 224 190 212 Q 194 170 188 136 Q 174 126 158 130 Z" fill="#5C3C28"/>
    {/* Paws */}
    <ellipse cx="29" cy="222" rx="20" ry="16" fill="#3A2418"/>
    <ellipse cx="171" cy="222" rx="20" ry="16" fill="#3A2418"/>
    {/* Torso */}
    <path d="M 43 128 Q 37 165 39 240 L 161 240 Q 163 165 157 128 Q 132 114 100 114 Q 68 114 43 128 Z" fill="#5C3C28"/>
    {/* Belly */}
    <ellipse cx="100" cy="185" rx="42" ry="50" fill="#8B6040" opacity="0.78"/>
    {/* Neck */}
    <path d="M 82 114 Q 82 132 100 134 Q 118 132 118 114 Q 110 108 100 108 Q 90 108 82 114 Z" fill="#5C3C28"/>
  </g>
);

const bearHead = (
  <g>
    {/* Ears */}
    <circle cx="56" cy="36" r="22" fill="#5C3C28"/>
    <circle cx="144" cy="36" r="22" fill="#5C3C28"/>
    <circle cx="56" cy="36" r="14" fill="#7A5038"/>
    <circle cx="144" cy="36" r="14" fill="#7A5038"/>
    {/* Head */}
    <circle cx="100" cy="80" r="54" fill="#5C3C28"/>
    {/* Head highlight */}
    <ellipse cx="86" cy="58" rx="24" ry="22" fill="white" opacity="0.06"/>
    {/* Snout */}
    <ellipse cx="100" cy="103" rx="29" ry="23" fill="#8B6850"/>
    {/* Nose */}
    <path d="M 88 93 Q 100 86 112 93 Q 112 103 100 105 Q 88 103 88 93 Z" fill="#1a0a08"/>
    <ellipse cx="95" cy="92" rx="4.5" ry="2.5" fill="white" opacity="0.28"/>
    <path d="M 100 105 L 100 112" stroke="#1a0a08" strokeWidth="2.8"/>
    <path d="M 100 112 Q 93 118 85 115" stroke="#1a0a08" strokeWidth="2.8" fill="none" strokeLinecap="round"/>
    <path d="M 100 112 Q 107 118 115 115" stroke="#1a0a08" strokeWidth="2.8" fill="none" strokeLinecap="round"/>
    {/* Eyes */}
    <circle cx="82" cy="74" r="11" fill="white"/>
    <circle cx="118" cy="74" r="11" fill="white"/>
    <circle cx="84" cy="74" r="7" fill="#1a1a1a"/>
    <circle cx="120" cy="74" r="7" fill="#1a1a1a"/>
    <circle cx="86" cy="72" r="3" fill="white"/>
    <circle cx="122" cy="72" r="3" fill="white"/>
    <circle cx="87.5" cy="73.5" r="1.3" fill="white"/>
    <circle cx="123.5" cy="73.5" r="1.3" fill="white"/>
    {/* Eyebrows */}
    <path d="M 73 64 Q 83 58 92 64" stroke="#3A2010" strokeWidth="3.5" fill="none" strokeLinecap="round"/>
    <path d="M 108 64 Q 117 58 127 64" stroke="#3A2010" strokeWidth="3.5" fill="none" strokeLinecap="round"/>
  </g>
);

// ─── Clothing Layers ──────────────────────────────────────────────────────

function HatLayer({ item }: { item: AvatarItem|null }) {
  if (!item) return null;
  switch (item.id) {
    case 'hat-c-1': return (// Baseball Cap – navy
      <g>
        <path d="M 60 50 Q 57 10 100 7 Q 143 10 140 50 Z" fill="#1a4a90"/>
        <rect x="60" y="44" width="80" height="10" rx="4" fill="#153878"/>
        <path d="M 60 50 Q 80 68 148 52 L 148 58 Q 80 76 60 56 Z" fill="#102e62"/>
        <path d="M 100 50 L 100 58 Q 138 64 162 48" stroke="#102e62" strokeWidth="10" fill="none" strokeLinecap="round"/>
        <circle cx="100" cy="10" r="5" fill="#0e2a55"/>
        <text x="96" y="36" fontSize="11" fill="#3a82e0" fontWeight="bold" opacity="0.8">T</text>
      </g>);
    case 'hat-c-2': return (// Snapback – orange
      <g>
        <path d="M 62 50 Q 59 14 100 10 Q 141 14 138 50 Z" fill="#D44818"/>
        <rect x="62" y="44" width="76" height="9" rx="3" fill="#B83A10"/>
        <path d="M 64 51 Q 100 70 152 51 L 152 57 Q 100 76 64 57 Z" fill="#A03010"/>
        <rect x="74" y="44" width="52" height="5" rx="2" fill="#943010" opacity="0.7"/>
      </g>);
    case 'hat-r-1': return (// Cowboy Hat – brown
      <g>
        <ellipse cx="100" cy="46" rx="62" ry="11" fill="#6B4810"/>
        <path d="M 62 44 Q 60 10 100 7 Q 140 10 138 44 Q 128 34 100 33 Q 72 34 62 44 Z" fill="#7a5418"/>
        <path d="M 38 44 Q 28 38 34 30 Q 62 42 100 44 Q 138 42 166 30 Q 172 38 162 44 Z" fill="#5e4010"/>
        <path d="M 78 30 Q 100 24 122 30" fill="none" stroke="#4a3008" strokeWidth="3"/>
      </g>);
    case 'hat-r-2': return (// Graduation Cap
      <g>
        <rect x="72" y="44" width="56" height="16" rx="5" fill="#111"/>
        <polygon points="100,10 148,42 52,42" fill="#1a1a1a"/>
        <ellipse cx="100" cy="42" rx="50" ry="6" fill="#111"/>
        <line x1="148" y1="12" x2="154" y2="38" stroke="#FFD700" strokeWidth="3.5"/>
        <circle cx="154" cy="42" r="6" fill="#FFD700"/>
      </g>);
    case 'hat-e-1': return (// Crown – epic purple
      <g>
        <path d="M 60 50 L 60 16 L 78 34 L 100 6 L 122 34 L 140 16 L 140 50 Z" fill="#9B30D0"/>
        <rect x="60" y="44" width="80" height="11" rx="4" fill="#7a20a8"/>
        <circle cx="78" cy="20" r="6" fill="#FF2244"/>
        <circle cx="100" cy="10" r="7" fill="#00C8FF"/>
        <circle cx="122" cy="20" r="6" fill="#FF2244"/>
        <path d="M 65 44 L 135 44" stroke="#7a20a8" strokeWidth="1"/>
      </g>);
    case 'hat-e-2': return (// Top Hat – epic
      <g>
        <ellipse cx="100" cy="48" rx="48" ry="9" fill="#111"/>
        <rect x="70" y="6" width="60" height="44" rx="5" fill="#1c1c1c"/>
        <rect x="68" y="40" width="64" height="10" rx="3" fill="#2a2a2a"/>
        <rect x="68" y="40" width="64" height="4" rx="2" fill="#8B6914"/>
      </g>);
    case 'hat-l-1': return (// Gold Crown – legendary
      <g>
        <defs>
          <radialGradient id="gcg" cx="50%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#FFE44C"/>
            <stop offset="100%" stopColor="#C88010"/>
          </radialGradient>
        </defs>
        <path d="M 56 52 L 56 12 L 76 33 L 100 3 L 124 33 L 144 12 L 144 52 Z" fill="url(#gcg)"/>
        <rect x="56" y="44" width="88" height="12" rx="5" fill="#D09018"/>
        <circle cx="76" cy="16" r="7" fill="#FF1744"/>
        <circle cx="100" cy="6" r="8" fill="#00E5FF"/>
        <circle cx="124" cy="16" r="7" fill="#76FF03"/>
        <text x="44" y="36" fontSize="13" fill="#FFD700" opacity="0.9">✦</text>
        <text x="150" y="26" fontSize="11" fill="#FFD700" opacity="0.85">✦</text>
        <text x="96" y="56" fontSize="8" fill="#FFF" opacity="0.7">✦</text>
      </g>);
    case 'hat-l-2': return (// Diamond Tiara – legendary
      <g>
        <path d="M 63 51 Q 66 36 78 32 Q 86 27 92 34 Q 100 23 108 34 Q 114 27 122 32 Q 134 36 137 51 Z" fill="#B8D8F0"/>
        <ellipse cx="100" cy="27" rx="9" ry="12" fill="#E0F8FF"/>
        <ellipse cx="79" cy="34" rx="6" ry="8" fill="#C0E8FF"/>
        <ellipse cx="121" cy="34" rx="6" ry="8" fill="#C0E8FF"/>
        <path d="M 63 51 Q 100 58 137 51" stroke="#00CCFF" strokeWidth="1.5" fill="none"/>
        <text x="93" y="30" fontSize="11" fill="#00BFFF">✦</text>
        <text x="44" y="46" fontSize="9" fill="#80DFFF" opacity="0.7">✦</text>
        <text x="147" y="40" fontSize="9" fill="#80DFFF" opacity="0.7">✦</text>
      </g>);
    default: {
      // Generic hat fallback — colored cap shape
      const col = RARITY_COLOR[item.rarity] ?? '#666';
      return (
        <g opacity="0.9">
          <path d="M 64 50 Q 62 16 100 12 Q 138 16 136 50 Z" fill={col} opacity="0.85"/>
          <rect x="64" y="44" width="72" height="9" rx="3" fill={col} opacity="0.6"/>
          <text x="91" y="38" fontSize="14" textAnchor="middle">{item.emoji}</text>
        </g>);
    }
  }
}

function JacketLayer({ item }: { item: AvatarItem|null }) {
  if (!item) return null;
  switch (item.id) {
    case 'jkt-c-1': return (// T-Shirt – white
      <g>
        <path d="M 50 130 L 12 148 L 10 215 L 50 215 L 50 238 L 150 238 L 150 215 L 190 215 L 188 148 L 150 130 L 132 114 Q 100 128 68 114 Z" fill="white"/>
        <path d="M 50 130 L 68 114 Q 100 128 132 114 L 150 130" fill="none" stroke="#ddd" strokeWidth="2.5"/>
        <path d="M 68 114 Q 100 130 132 114" fill="none" stroke="#ccc" strokeWidth="2"/>
      </g>);
    case 'jkt-c-2': return (// Casual Shirt
      <g>
        <path d="M 50 130 L 12 148 L 10 215 L 50 215 L 50 238 L 150 238 L 150 215 L 190 215 L 188 148 L 150 130 L 132 114 Q 100 128 68 114 Z" fill="#4a7ac0"/>
        <path d="M 68 114 Q 100 126 132 114 L 130 130 L 100 138 L 70 130 Z" fill="#3a6ab0"/> {/* collar */}
        <rect x="96" y="138" width="8" height="70" fill="#3a6ab0" opacity="0.4"/> {/* button line */}
        {[150,166,182,198].map((y,i)=><circle key={i} cx={100} cy={y} r={3} fill="#3a6ab0"/>)}
      </g>);
    case 'jkt-r-1': return (// Hoodie – blue
      <g>
        <path d="M 50 130 L 10 150 L 8 215 L 50 215 L 50 238 L 150 238 L 150 215 L 192 215 L 190 150 L 150 130 L 134 112 Q 100 126 66 112 Z" fill="#3070C0"/>
        <path d="M 66 112 Q 66 100 100 97 Q 134 100 134 112 L 128 128 Q 100 138 72 128 Z" fill="#2060B0"/> {/* hood */}
        <rect x="72" y="188" width="56" height="26" rx="5" fill="#2060B0"/> {/* pocket */}
        <line x1="92" y1="126" x2="90" y2="148" stroke="#1a50a0" strokeWidth="2.5"/>
        <line x1="108" y1="126" x2="110" y2="148" stroke="#1a50a0" strokeWidth="2.5"/>
      </g>);
    case 'jkt-r-2': return (// Blazer
      <g>
        <path d="M 50 130 L 12 145 L 10 238 L 100 238 L 100 120 L 72 114 Z" fill="#2C3E50"/>
        <path d="M 150 130 L 188 145 L 190 238 L 100 238 L 100 120 L 128 114 Z" fill="#2C3E50"/>
        <path d="M 100 118 L 78 148 L 50 134" fill="#C0392B"/> {/* lapels */}
        <path d="M 100 118 L 122 148 L 150 134" fill="#C0392B"/>
        <rect x="88" y="118" width="24" height="65" fill="white"/>
        <rect x="52" y="162" width="26" height="8" rx="2" fill="#1e2e3e"/>
        {[164,180,196].map((y,i)=><circle key={i} cx={100} cy={y} r={3.5} fill="#1e2e3e"/>)}
      </g>);
    case 'jkt-e-1': return (// Business Suit – dark
      <g>
        <path d="M 50 130 L 10 144 L 8 238 L 100 238 L 100 118 L 70 112 Z" fill="#1A1A2E"/>
        <path d="M 150 130 L 190 144 L 192 238 L 100 238 L 100 118 L 130 112 Z" fill="#1A1A2E"/>
        <path d="M 100 116 L 74 148 L 46 132" fill="#2E4482"/>
        <path d="M 100 116 L 126 148 L 154 132" fill="#2E4482"/>
        <rect x="86" y="116" width="28" height="55" fill="white"/>
        <path d="M 100 123 L 96 155 L 100 165 L 104 155 Z" fill="#C0392B"/>
        <path d="M 100 117 L 97 123 L 100 129 L 103 123 Z" fill="#A02820"/>
        <rect x="50" y="155" width="26" height="9" rx="2" fill="#0a0a1e"/>
        <rect x="54" y="150" width="4" height="12" rx="1" fill="white"/>
        {[165,181,197].map((y,i)=><circle key={i} cx={100} cy={y} r={4} fill="#0a0a1e"/>)}
      </g>);
    case 'jkt-e-2': return (// Pilot Jacket
      <g>
        <path d="M 50 130 L 10 148 L 8 238 L 100 238 L 100 118 L 70 112 Z" fill="#2C1A08"/>
        <path d="M 150 130 L 190 148 L 192 238 L 100 238 L 100 118 L 130 112 Z" fill="#2C1A08"/>
        <path d="M 100 116 L 75 145 L 48 132" fill="#5a3010"/>
        <path d="M 100 116 L 125 145 L 152 132" fill="#5a3010"/>
        <rect x="87" y="116" width="26" height="55" fill="#E0C888"/>
        <rect x="12" y="190" width="36" height="20" rx="5" fill="#3C2210"/> {/* left cuff */}
        <rect x="152" y="190" width="36" height="20" rx="5" fill="#3C2210"/>
        <rect x="50" y="155" width="26" height="8" rx="2" fill="#3C2210"/>
        <text x="52" y="152" fontSize="9" fill="#C8A040">★</text>
      </g>);
    case 'jkt-l-1': return (// Armani Suit – legendary
      <g>
        <path d="M 50 130 L 8 144 L 6 240 L 100 240 L 100 116 L 68 110 Z" fill="#0A0A1E"/>
        <path d="M 150 130 L 192 144 L 194 240 L 100 240 L 100 116 L 132 110 Z" fill="#0A0A1E"/>
        <path d="M 100 115 L 73 149 L 44 132" fill="#1e3464"/>
        <path d="M 100 115 L 127 149 L 156 132" fill="#1e3464"/>
        <rect x="85" y="115" width="30" height="58" fill="white"/>
        <path d="M 100 122 L 96 156 L 100 167 L 104 156 Z" fill="#8B0000"/>
        <path d="M 100 116 L 97 122 L 100 128 L 103 122 Z" fill="#6a0000"/>
        {[167,183,199].map((y,i)=><circle key={i} cx={100} cy={y} r={4.5} fill="#c8a020"/>)}
        <text x="50" y="150" fontSize="11" fill="#FFD700" opacity="0.7">✦</text>
        <text x="136" y="150" fontSize="11" fill="#FFD700" opacity="0.7">✦</text>
      </g>);
    case 'jkt-l-2': return (// Gold Blazer – legendary
      <g>
        <path d="M 50 130 L 10 146 L 8 240 L 100 240 L 100 116 L 70 112 Z" fill="#B8860B"/>
        <path d="M 150 130 L 190 146 L 192 240 L 100 240 L 100 116 L 130 112 Z" fill="#B8860B"/>
        <path d="M 50 130 L 70 112 L 100 116 L 100 240 L 62 240 Z" fill="#DAA520" opacity="0.35"/>
        <path d="M 100 114 L 75 147 L 48 132" fill="#FFD700"/>
        <path d="M 100 114 L 125 147 L 152 132" fill="#FFD700"/>
        <rect x="86" y="114" width="28" height="56" fill="white"/>
        {[163,179,195].map((y,i)=><circle key={i} cx={100} cy={y} r={5} fill="#FFD700"/>)}
        <text x="52" y="148" fontSize="12" fill="#FFD700">✦</text>
        <text x="136" y="148" fontSize="12" fill="#FFD700">✦</text>
      </g>);
    default: {
      const col = RARITY_COLOR[item.rarity] ?? '#666';
      return (
        <g opacity="0.88">
          <path d="M 50 130 L 12 148 L 10 238 L 50 238 L 50 130 Z" fill={col} opacity="0.7"/>
          <path d="M 150 130 L 188 148 L 190 238 L 150 238 L 150 130 Z" fill={col} opacity="0.7"/>
          <rect x="50" y="128" width="100" height="110" rx="5" fill={col} opacity="0.55"/>
        </g>);
    }
  }
}

function AccessoryLayer({ item }: { item: AvatarItem|null }) {
  if (!item) return null;
  switch (item.id) {
    case 'acc-c-1': return (// Sunglasses – black
      <g>
        <rect x="67" y="66" width="26" height="17" rx="6" fill="#111" opacity="0.88"/>
        <rect x="107" y="66" width="26" height="17" rx="6" fill="#111" opacity="0.88"/>
        <rect x="92" y="70" width="16" height="5" fill="#222"/>
        <line x1="67" y1="74" x2="50" y2="70" stroke="#222" strokeWidth="2.5"/>
        <line x1="133" y1="74" x2="150" y2="70" stroke="#222" strokeWidth="2.5"/>
      </g>);
    case 'acc-c-2': return (// Watch – on left wrist
      <g>
        <rect x="9" y="196" width="38" height="14" rx="4" fill="#555"/>
        <rect x="16" y="190" width="24" height="24" rx="5" fill="#888"/>
        <circle cx="28" cy="202" r="9" fill="#1a1a2e"/>
        <line x1="28" y1="202" x2="28" y2="196" stroke="white" strokeWidth="1.8"/>
        <line x1="28" y1="202" x2="33" y2="205" stroke="white" strokeWidth="1.8"/>
        <circle cx="28" cy="202" r="1.5" fill="#7EF658"/>
      </g>);
    case 'acc-r-1': return (// Designer Shades – tinted
      <g>
        <rect x="66" y="65" width="28" height="18" rx="9" fill="#2244AA" opacity="0.82"/>
        <rect x="106" y="65" width="28" height="18" rx="9" fill="#2244AA" opacity="0.82"/>
        <rect x="67" y="66" width="28" height="18" rx="9" fill="none" stroke="#4466CC" strokeWidth="1.5"/>
        <rect x="107" y="66" width="28" height="18" rx="9" fill="none" stroke="#4466CC" strokeWidth="1.5"/>
        <rect x="93" y="69" width="14" height="6" fill="#3355BB"/>
        <line x1="66" y1="73" x2="48" y2="68" stroke="#4466CC" strokeWidth="2.5"/>
        <line x1="134" y1="73" x2="152" y2="68" stroke="#4466CC" strokeWidth="2.5"/>
      </g>);
    case 'acc-r-2': return (// Chain – gold
      <g>
        <path d="M 67 122 Q 100 136 133 122" stroke="#D4AF37" strokeWidth="5" fill="none" strokeLinecap="round"/>
        <path d="M 67 122 Q 100 136 133 122" stroke="#F0D050" strokeWidth="2" fill="none" strokeLinecap="round" opacity="0.5"/>
        <circle cx="100" cy="134" r="7" fill="#D4AF37"/>
        <circle cx="100" cy="134" r="4.5" fill="#B8860B"/>
        <circle cx="100" cy="134" r="2" fill="#FFD700"/>
      </g>);
    case 'acc-e-1': return (// Gold Ring – on right hand
      <g>
        <ellipse cx="168" cy="212" rx="13" ry="10" fill="none" stroke="#FFD700" strokeWidth="4"/>
        <ellipse cx="168" cy="208" rx="7" ry="7" fill="#00BFFF"/>
        <ellipse cx="166" cy="206" rx="2.5" ry="2" fill="white" opacity="0.5"/>
      </g>);
    case 'acc-e-2': return (// Medal – chest
      <g>
        <path d="M 92 132 L 97 162 L 100 160 L 103 162 L 108 132 Z" fill="#C0392B"/>
        <circle cx="100" cy="165" r="14" fill="#FFD700"/>
        <circle cx="100" cy="165" r="11" fill="#DAA520"/>
        <text x="96" y="169" fontSize="9" fill="#8B6914">★</text>
      </g>);
    case 'acc-l-1': return (// Trophy – held in right hand area
      <g transform="translate(148,162)">
        <rect x="5" y="29" width="32" height="7" rx="2" fill="#B8860B"/>
        <rect x="10" y="24" width="22" height="7" rx="1" fill="#DAA520"/>
        <path d="M 8 2 Q 3 14 8 22 L 32 22 Q 37 14 32 2 Z" fill="#FFD700"/>
        <path d="M 7 9 Q -2 12 0 20 L 8 18 Z" fill="#FFD700"/>
        <path d="M 33 9 Q 42 12 40 20 L 32 18 Z" fill="#FFD700"/>
        <circle cx="20" cy="10" r="5" fill="#F0D040"/>
        <text x="14" y="19" fontSize="7" fill="#8B6914">★</text>
        <text x="18" y="36" fontSize="7" fill="#FFF" opacity="0.7">✦</text>
      </g>);
    case 'acc-l-2': return (// Diamond – on chest
      <g>
        <polygon points="100,130 115,145 100,160 85,145" fill="#B0E8FF"/>
        <polygon points="100,130 115,145 100,145" fill="#E0F8FF"/>
        <polygon points="100,160 115,145 100,145" fill="#80C8E8"/>
        <polygon points="100,130 85,145 100,145" fill="#C0F0FF"/>
        <polygon points="100,160 85,145 100,145" fill="#60A8C8"/>
        <text x="96" y="129" fontSize="10" fill="#00BFFF" opacity="0.8">✦</text>
      </g>);
    default: {
      const col = RARITY_COLOR[item.rarity] ?? '#666';
      return (
        <g>
          <circle cx="100" cy="130" r="12" fill={col} opacity="0.6"/>
          <text x="95" y="134" fontSize="12">{item.emoji}</text>
        </g>);
    }
  }
}

function ShoesLayer({ item }: { item: AvatarItem|null }) {
  if (!item) return null;
  const shoe = (cx: number, color: string, sole: string, laceColor: string, extra?: JSX.Element) => (
    <g>
      <rect x={cx-23} y={268} width={46} height={22} rx={9} fill={color}/>
      <ellipse cx={cx} cy={289} rx={24} ry={10} fill={sole}/>
      <path d={`M ${cx-23} 268 Q ${cx} 258 ${cx+23} 268`} fill={color} opacity="0.7"/>
      <rect x={cx-14} y={270} width={8} height={4} rx="1.5" fill={laceColor}/>
      <rect x={cx-4} y={270} width={8} height={4} rx="1.5" fill={laceColor}/>
      <rect x={cx+6} y={270} width={8} height={4} rx="1.5" fill={laceColor}/>
      {extra}
    </g>
  );
  switch (item.id) {
    case 'sho-c-1': return <g>{shoe(78,'white','#e8e8e8','#ccc')}{shoe(122,'white','#e8e8e8','#ccc')}</g>;
    case 'sho-c-2': return (// Sandals
      <g>
        <ellipse cx="78" cy="287" rx="24" ry="10" fill="#C8A050"/>
        <ellipse cx="122" cy="287" rx="24" ry="10" fill="#C8A050"/>
        <rect x="60" y="282" width="36" height="4" rx="2" fill="#A07030"/>
        <rect x="104" y="282" width="36" height="4" rx="2" fill="#A07030"/>
        <rect x="70" y="274" width="16" height="4" rx="2" fill="#A07030"/>
        <rect x="114" y="274" width="16" height="4" rx="2" fill="#A07030"/>
      </g>);
    case 'sho-r-1': return (// Air Jordan – red/black
      <g>
        {shoe(78,'#C0392B','#921C0E','rgba(0,0,0,0.5)',<path d="M 60 272 Q 78 264 101 270" fill="none" stroke="#D44020" strokeWidth="2.5"/>)}
        {shoe(122,'#C0392B','#921C0E','rgba(0,0,0,0.5)',<path d="M 104 272 Q 122 264 145 270" fill="none" stroke="#D44020" strokeWidth="2.5"/>)}
      </g>);
    case 'sho-r-2': return (// Boots
      <g>
        <rect x="55" y="252" width="46" height="38" rx="8" fill="#4a3020"/>
        <ellipse cx="78" cy="290" rx="25" ry="10" fill="#3a2210"/>
        <rect x="99" y="252" width="46" height="38" rx="8" fill="#4a3020"/>
        <ellipse cx="122" cy="290" rx="25" ry="10" fill="#3a2210"/>
        <rect x="57" y="260" width="42" height="3" rx="1" fill="#6a4830"/>
        <rect x="101" y="260" width="42" height="3" rx="1" fill="#6a4830"/>
      </g>);
    case 'sho-e-1': return (// Oxford – brown leather
      <g>
        <rect x="55" y="270" width="46" height="22" rx="7" fill="#6B3A18"/>
        <ellipse cx="78" cy="291" rx="25" ry="10" fill="#5a2e10"/>
        <path d="M 55 270 Q 78 260 101 270" fill="#7B4828"/>
        <rect x="99" y="270" width="46" height="22" rx="7" fill="#6B3A18"/>
        <ellipse cx="122" cy="291" rx="25" ry="10" fill="#5a2e10"/>
        <path d="M 99 270 Q 122 260 145 270" fill="#7B4828"/>
        <rect x="60" y="274" width="36" height="3" rx="1" fill="#8B5030" opacity="0.6"/>
        <rect x="104" y="274" width="36" height="3" rx="1" fill="#8B5030" opacity="0.6"/>
      </g>);
    case 'sho-e-2': return (// High Platform
      <g>
        <rect x="55" y="260" width="46" height="14" rx="6" fill="#222"/>
        <rect x="55" y="272" width="46" height="20" rx="6" fill="#111"/>
        <ellipse cx="78" cy="291" rx="25" ry="10" fill="#333"/>
        <rect x="99" y="260" width="46" height="14" rx="6" fill="#222"/>
        <rect x="99" y="272" width="46" height="20" rx="6" fill="#111"/>
        <ellipse cx="122" cy="291" rx="25" ry="10" fill="#333"/>
      </g>);
    case 'sho-l-1': return (// Gold Sneakers – legendary
      <g>
        {shoe(78,'#DAA520','#B8860B','white',<><path d="M 55 268 Q 78 258 101 268" fill="none" stroke="#FFD700" strokeWidth="2"/><text x="62" y="283" fontSize="9" fill="#fff">✦</text></>)}
        {shoe(122,'#DAA520','#B8860B','white',<><path d="M 99 268 Q 122 258 145 268" fill="none" stroke="#FFD700" strokeWidth="2"/><text x="106" y="283" fontSize="9" fill="#fff">✦</text></>)}
      </g>);
    case 'sho-l-2': return (// Diamond Kicks – legendary
      <g>
        {shoe(78,'#C0E8FF','#80C0E8','white',<text x="62" y="285" fontSize="9" fill="#00BFFF">✦</text>)}
        {shoe(122,'#C0E8FF','#80C0E8','white',<text x="106" y="285" fontSize="9" fill="#00BFFF">✦</text>)}
      </g>);
    default: {
      const col = RARITY_COLOR[item.rarity] ?? '#666';
      return <g>{shoe(78, col, '#444', 'white')}{shoe(122, col, '#444', 'white')}</g>;
    }
  }
}

// ─── Main Avatar SVG ──────────────────────────────────────────────────────
export function TorOsoSVG({
  avatar, ownedItems = [], width = 200,
}: {
  avatar: UserAvatar|null; ownedItems?: OwnedItem[]; width?: number;
}) {
  const gender = avatar?.gender ?? 'bull';
  const hat  = getItem('hat',        avatar, ownedItems);
  const jack = getItem('jacket',     avatar, ownedItems);
  const acc  = getItem('accessory',  avatar, ownedItems);
  const bg   = getItem('background', avatar, ownedItems);
  const shoe = getItem('shoes',      avatar, ownedItems);

  const hasLegendary = [hat, jack, acc, shoe, bg].some(i => i?.rarity === 'legendary');

  return (
    <svg viewBox="0 0 200 320" width={width} height={width * 1.6}
      xmlns="http://www.w3.org/2000/svg"
      style={{ borderRadius: 16, display: 'block' }}>
      <defs>
        <filter id="legendary-glow" x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="5" result="blur"/>
          <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
        </filter>
        <radialGradient id="legendary-shine" cx="50%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#FFE044" stopOpacity="0.18"/>
          <stop offset="100%" stopColor="#FFD700" stopOpacity="0"/>
        </radialGradient>
      </defs>

      {/* 1. Background */}
      <BgLayer item={bg}/>
      {/* Legendary background glow overlay */}
      {bg?.rarity === 'legendary' && (
        <rect width="200" height="320" fill="url(#legendary-shine)" rx="16"/>
      )}

      {/* 2. Lower body (legs) */}
      {gender === 'bull' ? bullLower : bearLower}
      {/* 3. Shoes (over feet) */}
      <ShoesLayer item={shoe}/>
      {shoe?.rarity === 'legendary' && <LegendarySparkles cx={100} cy={285}/>}

      {/* 4. Upper body (torso + arms, no head) */}
      {gender === 'bull' ? bullUpper : bearUpper}
      {/* 5. Jacket (over torso) */}
      <JacketLayer item={jack}/>
      {jack?.rarity === 'legendary' && <LegendarySparkles cx={100} cy={185}/>}

      {/* 6. Head with face */}
      {gender === 'bull' ? bullHead : bearHead}
      {/* 7. Accessories on face/neck */}
      <AccessoryLayer item={acc}/>
      {acc?.rarity === 'legendary' && <LegendarySparkles cx={100} cy={125}/>}

      {/* 8. Hat (always on top) */}
      <HatLayer item={hat}/>
      {hat?.rarity === 'legendary' && <LegendarySparkles cx={100} cy={30}/>}

      {/* Overall legendary aura at the border */}
      {hasLegendary && (
        <rect x="1" y="1" width="198" height="318" rx="15" fill="none"
          stroke="#FFD700" strokeWidth="2.5">
          <animate attributeName="opacity" values="0.3;0.8;0.3" dur="2s" repeatCount="indefinite"/>
        </rect>
      )}
    </svg>
  );
}

// ─── Avatar Display Card (wrapper for different sizes) ───────────────────
export function AvatarDisplay({
  avatar, ownedItems = [], size = 'large', onClick,
}: {
  avatar: UserAvatar|null;
  ownedItems?: OwnedItem[];
  size?: 'large'|'medium'|'small';
  onClick?: () => void;
}) {
  const px = size === 'large' ? 130 : size === 'medium' ? 72 : 40;
  const bg  = getItem('background', avatar, ownedItems);
  const borderColor = bg ? RARITY_COLOR[bg.rarity] : 'var(--bdr)';

  return (
    <div
      onClick={onClick}
      style={{
        width: px, height: px * 1.6,
        borderRadius: size === 'large' ? 20 : 12,
        border: `2px solid ${borderColor}`,
        overflow: 'hidden', flexShrink: 0,
        cursor: onClick ? 'pointer' : 'default',
        display: 'block',
      }}>
      <TorOsoSVG avatar={avatar} ownedItems={ownedItems} width={px}/>
    </div>
  );
}
