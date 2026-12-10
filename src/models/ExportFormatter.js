function getMoleculeName(mapping) {
  if (!mapping.sdfData) return 'LIG';
  return mapping.sdfData.split(/\r?\n/)[0].trim() || 'LIG';
}

function dist(a, b) {
  const dx = a.x - b.x, dy = a.y - b.y, dz = a.z - b.z;
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

// ── Vector helpers (operate on { x, y, z }) ─────────────────────────────────────

const vSub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const vScale = (a, k) => ({ x: a.x * k, y: a.y * k, z: a.z * k });
const vDot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const vCross = (a, b) => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
});

// Bead COG in nm (COGs are stored in Angstrom).
const posNm = (mapping, idx) => {
  const c = mapping.beads[idx].cog;
  return { x: c.x / 10, y: c.y / 10, z: c.z / 10 };
};

// virtual_sites3 funct 4 (3out): r_s = r_i + a·r_ij + b·r_ik + c·(r_ij × r_ik).
// Solve the 3x3 system for a, b, c so the site lands exactly on its COG; returns
// null if the three constructors are collinear (no out-of-plane frame).
function vsite3outParams(s, ri, rj, rk) {
  const u = vSub(rj, ri), v = vSub(rk, ri), w = vCross(u, v), d = vSub(s, ri);
  const uu = vDot(u, u), uv = vDot(u, v), vv = vDot(v, v), ww = vDot(w, w);
  const det = uu * vv - uv * uv;
  if (Math.abs(det) < 1e-9 || ww < 1e-12) return null;
  const ud = vDot(u, d), vd = vDot(v, d);
  return {
    a: (ud * vv - vd * uv) / det,
    b: (uu * vd - uv * ud) / det,
    c: vDot(d, w) / ww,
  };
}

// virtual_sites4 funct 2 (4fdn): r_ja = a·r_ik − r_ij, r_jb = b·r_il − r_ij,
// r_m = r_ja × r_jb, r_s = r_i + c·r_m/|r_m|. Since r_m ⟂ r_ja, r_jb, aligning it
// with d = r_s − r_i requires d ⟂ r_ja and d ⟂ r_jb, giving a, b directly; c is the
// signed projection of d onto r_m. Returns null in degenerate configurations.
function vsite4fdnParams(s, ri, rj, rk, rl) {
  const q = vSub(rj, ri), p = vSub(rk, ri), t = vSub(rl, ri), d = vSub(s, ri);
  const dp = vDot(d, p), dt = vDot(d, t), dq = vDot(d, q);
  if (Math.abs(dp) < 1e-9 || Math.abs(dt) < 1e-9) return null;
  const a = dq / dp, b = dq / dt;
  const rm = vCross(vSub(vScale(p, a), q), vSub(vScale(t, b), q));
  const lm = Math.sqrt(vDot(rm, rm));
  if (lm < 1e-9) return null;
  return { a, b, c: vDot(d, rm) / lm };
}

function angleDeg(cogA, cogB, cogC) {
  const ax = cogA.x - cogB.x, ay = cogA.y - cogB.y, az = cogA.z - cogB.z;
  const cx = cogC.x - cogB.x, cy = cogC.y - cogB.y, cz = cogC.z - cogB.z;
  const lenA = Math.sqrt(ax * ax + ay * ay + az * az);
  const lenC = Math.sqrt(cx * cx + cy * cy + cz * cz);
  if (!lenA || !lenC) return 0;
  const d = (ax * cx + ay * cy + az * cz) / (lenA * lenC);
  return Math.acos(Math.max(-1, Math.min(1, d))) * 180 / Math.PI;
}

// Signed dihedral angle (degrees) for four points A-B-C-D, measured around B-C.
function dihedralDeg(a, b, c, d) {
  const b1x = b.x - a.x, b1y = b.y - a.y, b1z = b.z - a.z;
  const b2x = c.x - b.x, b2y = c.y - b.y, b2z = c.z - b.z;
  const b3x = d.x - c.x, b3y = d.y - c.y, b3z = d.z - c.z;
  // n1 = b1 × b2
  const n1x = b1y * b2z - b1z * b2y, n1y = b1z * b2x - b1x * b2z, n1z = b1x * b2y - b1y * b2x;
  // n2 = b2 × b3
  const n2x = b2y * b3z - b2z * b3y, n2y = b2z * b3x - b2x * b3z, n2z = b2x * b3y - b2y * b3x;
  const lenN1 = Math.sqrt(n1x * n1x + n1y * n1y + n1z * n1z);
  const lenN2 = Math.sqrt(n2x * n2x + n2y * n2y + n2z * n2z);
  if (!lenN1 || !lenN2) return 0;
  const cosA = (n1x * n2x + n1y * n2y + n1z * n2z) / (lenN1 * lenN2);
  // Sign: positive if b2 · (n1 × n2) > 0
  const crossX = n1y * n2z - n1z * n2y;
  const crossY = n1z * n2x - n1x * n2z;
  const crossZ = n1x * n2y - n1y * n2x;
  const sign = (b2x * crossX + b2y * crossY + b2z * crossZ) >= 0 ? 1 : -1;
  return sign * Math.acos(Math.max(-1, Math.min(1, cosA))) * 180 / Math.PI;
}

// ── NDX ───────────────────────────────────────────────────────────────────────

export function generateNdx(mapping) {
  const lines = [];
  mapping.beads.forEach((bead, idx) => {
    lines.push(`[ B${idx + 1} ]`);
    lines.push(bead.atom_indices.map(i => i + 1).join(' '));
  });
  return lines.join('\n') + '\n';
}

// ── GRO ───────────────────────────────────────────────────────────────────────

export function generateGro(mapping) {
  const molName = getMoleculeName(mapping);
  const lines = [molName, String(mapping.beads.length)];
  mapping.beads.forEach((bead, idx) => {
    const { cog } = bead;
    const line =
      String(1).padStart(5) +
      'LIG'.padEnd(5) +
      `B${idx + 1}`.padStart(5) +
      String(idx + 1).padStart(5) +
      (cog.x / 10).toFixed(3).padStart(8) +
      (cog.y / 10).toFixed(3).padStart(8) +
      (cog.z / 10).toFixed(3).padStart(8);
    lines.push(line);
  });
  lines.push('10 10 10');
  return lines.join('\n') + '\n';
}

// ── ITP helpers ───────────────────────────────────────────────────────────────

const NREXCL = 1;
const EXCLUSION_CUTOFF_NM = 1.0;

// With nrexcl = 1 GROMACS only excludes directly bonded beads. Every other pair
// (virtual sites included) within EXCLUSION_CUTOFF_NM along the bond path — the
// shortest sum of bond lengths connecting them — is excluded explicitly here.
// Edges are bonds plus VS↔constructor links, weighted by COG distance; a bounded
// Dijkstra from each bead collects the reachable ones. Returns a Map of bead
// index → set of higher-indexed partner bead indices.
function computeBondPathExclusions(mapping) {
  const byOwner = new Map();
  const n = mapping.beads.length;

  const adj = Array.from({ length: n }, () => []); // { to, w } with w in nm
  const addEdge = (a, b) => {
    const cogA = mapping.beads[a]?.cog, cogB = mapping.beads[b]?.cog;
    if (!cogA || !cogB) return;
    const w = dist(cogA, cogB) / 10; // COGs are in Angstrom
    adj[a].push({ to: b, w });
    adj[b].push({ to: a, w });
  };
  mapping.bonds.forEach(({ a, b }) => addEdge(a, b));
  mapping.virtualSites.forEach(vsIdx =>
    (mapping.vsConnections[vsIdx] || []).forEach(c => { if (c >= 0 && c < n) addEdge(vsIdx, c); })
  );

  const seen = new Set();
  for (let src = 0; src < n; src++) {
    if (!mapping.beads[src]?.cog) continue;
    const distMap = new Map([[src, 0]]);
    const settled = new Set();
    for (; ;) {
      let u = -1, best = Infinity;
      distMap.forEach((d, node) => { if (!settled.has(node) && d < best) { best = d; u = node; } });
      if (u === -1) break;
      settled.add(u);
      for (const { to, w } of adj[u]) {
        const nd = best + w;
        if (nd < EXCLUSION_CUTOFF_NM && nd < (distMap.get(to) ?? Infinity)) distMap.set(to, nd);
      }
    }
    distMap.forEach((_, other) => {
      if (other === src) return;
      const owner = Math.min(src, other), partner = Math.max(src, other);
      const key = `${owner}-${partner}`;
      if (seen.has(key)) return;
      seen.add(key);
      if (!byOwner.has(owner)) byOwner.set(owner, new Set());
      byOwner.get(owner).add(partner);
    });
  }
  return byOwner;
}

function computeMasses(mapping) {
  const masses = mapping.beads.map(bead => {
    const t = bead.type || '';
    if (t.startsWith('T')) return 36;
    if (t.startsWith('S')) return 54;
    return 72;
  });
  mapping.virtualSites.forEach(vsIdx => {
    const constructors = mapping.vsConnections[vsIdx] || [];
    if (!constructors.length) return;
    const share = masses[vsIdx] / constructors.length;
    constructors.forEach(cIdx => { masses[cIdx] += share; });
    masses[vsIdx] = 0;
  });
  return masses;
}

function computeCharges(mapping) {
  if (!mapping.molJson) return mapping.beads.map(() => 0);
  const molObj = mapping.molJson.molecules[0];
  const defaultChg = mapping.molJson.defaults?.atom?.chg ?? 0;
  return mapping.beads.map(bead =>
    bead.atom_indices.reduce((sum, aIdx) => {
      const atom = molObj.atoms?.[aIdx] || {};
      return sum + (atom.chg !== undefined ? atom.chg : defaultChg);
    }, 0)
  );
}

// ── ITP ───────────────────────────────────────────────────────────────────────

export function generateItp(mapping) {
  const masses = computeMasses(mapping);
  const charges = computeCharges(mapping);
  const lines = [];

  // [moleculetype]
  lines.push('[moleculetype]');
  lines.push('; molname    nrexcl');
  lines.push(`  ligand           ${NREXCL}`);
  lines.push('');

  // [atoms]
  lines.push('[atoms]');
  lines.push('; nr type resnr residue atom cgnr charge mass');
  mapping.beads.forEach((bead, idx) => {
    const nr = String(idx + 1).padStart(4);
    const type = (bead.type || '???').padEnd(6);
    const resnr = '1'.padStart(4);
    const atom = `B${idx + 1}`.padEnd(5);
    const cgnr = String(idx + 1).padStart(4);
    const charge = charges[idx].toFixed(3).padStart(8);
    const mass = masses[idx].toFixed(3).padStart(8);
    lines.push(`${nr}  ${type}  ${resnr}     LIG  ${atom}${cgnr}${charge}${mass}`);
  });
  lines.push('');

  // [bonds]
  const regularBonds = mapping.bonds.filter(b => !b.constraint);
  if (regularBonds.length > 0) {
    lines.push('[bonds]');
    lines.push('; i  j  funct  length  force_k');
    regularBonds.forEach(({ a, b }) => {
      const cogA = mapping.beads[a]?.cog, cogB = mapping.beads[b]?.cog;
      if (!cogA || !cogB) return;
      const len = (dist(cogA, cogB) / 10).toFixed(3);
      lines.push(`  ${String(a + 1).padStart(2)}  ${String(b + 1).padStart(2)}   1    ${len}   15000`);
    });
    lines.push('');
  }

  // [constraints]
  const constraintBonds = mapping.bonds.filter(b => b.constraint);
  if (constraintBonds.length > 0) {
    lines.push('#ifndef FLEXIBLE');
    lines.push('[constraints]');
    lines.push('#endif');
    lines.push('; i  j  funct  length');
    constraintBonds.forEach(({ a, b }) => {
      const cogA = mapping.beads[a]?.cog, cogB = mapping.beads[b]?.cog;
      if (!cogA || !cogB) return;
      const len = (dist(cogA, cogB) / 10).toFixed(3);
      lines.push(`  ${String(a + 1).padStart(2)}  ${String(b + 1).padStart(2)}   1    ${len}  100000`);
    });
    lines.push('');
  }

  // [angles]
  if (mapping.angles.length > 0) {
    lines.push('[angles]');
    lines.push('; i  j  k  funct  angle  force_k');
    mapping.angles.forEach(([a, b, c]) => {
      const cogA = mapping.beads[a]?.cog;
      const cogB = mapping.beads[b]?.cog;
      const cogC = mapping.beads[c]?.cog;
      if (!cogA || !cogB || !cogC) return;
      const ang = angleDeg(cogA, cogB, cogC).toFixed(1);
      lines.push(`  ${String(a + 1).padStart(2)}  ${String(b + 1).padStart(2)}  ${String(c + 1).padStart(2)}    2   ${ang.padStart(6)}    250`);
    });
    lines.push('');
  }

  // [dihedrals]
  if (mapping.dihedrals.length > 0) {
    lines.push('[dihedrals]');
    lines.push('; improper');
    lines.push('; i  j  k  l  funct  ref.angle  force_k');
    mapping.dihedrals.forEach(([a, b, c, d]) => {
      const cogA = mapping.beads[a]?.cog, cogB = mapping.beads[b]?.cog;
      const cogC = mapping.beads[c]?.cog, cogD = mapping.beads[d]?.cog;
      const ang = (cogA && cogB && cogC && cogD)
        ? dihedralDeg(cogA, cogB, cogC, cogD).toFixed(1)
        : '0.0';
      lines.push(
        `  ${String(a + 1).padStart(2)}  ${String(b + 1).padStart(2)}  ${String(c + 1).padStart(2)}  ${String(d + 1).padStart(2)}    2  ${ang.padStart(7)}       100`
      );
    });
    lines.push('');
  }

  // [dihedrals] proper
  if (mapping.properDihedrals?.length > 0) {
    lines.push('[dihedrals]');
    lines.push('; proper');
    lines.push('; i  j  k  l  funct  phi0  force_k  mult');
    mapping.properDihedrals.forEach(([a, b, c, d]) => {
      const cogA = mapping.beads[a]?.cog, cogB = mapping.beads[b]?.cog;
      const cogC = mapping.beads[c]?.cog, cogD = mapping.beads[d]?.cog;
      const phi = (cogA && cogB && cogC && cogD)
        ? dihedralDeg(cogA, cogB, cogC, cogD).toFixed(1)
        : '0.0';
      lines.push(
        `  ${String(a + 1).padStart(2)}  ${String(b + 1).padStart(2)}  ${String(c + 1).padStart(2)}  ${String(d + 1).padStart(2)}    1  ${phi.padStart(7)}      50.0    1`
      );
    });
    lines.push('');
  }

  // [virtual_sites3/4]
  if (mapping.virtualSites.length > 0) {
    const pad = i => String(i + 1).padStart(3);
    const fmt = x => x.toFixed(6).padStart(10);
    const vs3 = [], vs4 = [], vsn = [];
    mapping.virtualSites.forEach(vsIdx => {
      const cs = mapping.vsConnections[vsIdx] || [];
      const s = mapping.beads[vsIdx]?.cog ? posNm(mapping, vsIdx) : null;
      let params = null;
      if (s && cs.length === 3) {
        params = vsite3outParams(s, posNm(mapping, cs[0]), posNm(mapping, cs[1]), posNm(mapping, cs[2]));
        if (params) { vs3.push({ vsIdx, cs, params }); return; }
      } else if (s && cs.length === 4) {
        params = vsite4fdnParams(s, posNm(mapping, cs[0]), posNm(mapping, cs[1]), posNm(mapping, cs[2]), posNm(mapping, cs[3]));
        if (params) { vs4.push({ vsIdx, cs, params }); return; }
      }
      vsn.push({ vsIdx, cs });
    });

    if (vs3.length > 0) {
      lines.push('[virtual_sites3]');
      lines.push('; site  ai  aj  ak  funct  a  b  c');
      vs3.forEach(({ vsIdx, cs, params }) => {
        lines.push(`  ${pad(vsIdx)}  ${cs.map(pad).join('  ')}    4  ${fmt(params.a)}  ${fmt(params.b)}  ${fmt(params.c)}`);
      });
      lines.push('');
    }
    if (vs4.length > 0) {
      lines.push('[virtual_sites4]');
      lines.push('; site  ai  aj  ak  al  funct  a  b  c');
      vs4.forEach(({ vsIdx, cs, params }) => {
        lines.push(`  ${pad(vsIdx)}  ${cs.map(pad).join('  ')}    2  ${fmt(params.a)}  ${fmt(params.b)}  ${fmt(params.c)}`);
      });
      lines.push('');
    }
    if (vsn.length > 0) {
      lines.push('[virtual_sitesn]');
      lines.push('; site funct  constructing atom indices');
      vsn.forEach(({ vsIdx, cs }) => {
        lines.push(`  ${pad(vsIdx)}     1     ${cs.map(i => i + 1).join(' ')}`);
      });
      lines.push('');
    }
  }

  // [exclusions]
  const exclusions = computeBondPathExclusions(mapping);
  if (exclusions.size > 0) {
    lines.push('[exclusions]');
    lines.push('; bead  excluded beads');
    [...exclusions.keys()].sort((a, b) => a - b).forEach(i => {
      const others = [...exclusions.get(i)].sort((a, b) => a - b).map(k => k + 1);
      lines.push(`  ${String(i + 1).padStart(3)}  ${others.join(' ')}`);
    });
    lines.push('');
  }

  return lines.join('\n') + '\n';
}

// ── Mapping JSON ──────────────────────────────────────────────────────────────

export function generateMappingJson(mapping) {
  // Start from the merged default + uploaded rules
  const result = {}
  for (const [sig, types] of Object.entries(mapping.combinedMappings)) {
    result[sig] = [...types]
  }

  // Fold in manually entered bead types so they are preserved on reload
  for (const bead of mapping.beads) {
    if (!bead.type || !bead.signature) continue
    if (!result[bead.signature]) {
      result[bead.signature] = [bead.type]
    } else if (!result[bead.signature].includes(bead.type)) {
      result[bead.signature].unshift(bead.type)
    }
  }

  return JSON.stringify(result, null, 2)
}

// ── Download helper ───────────────────────────────────────────────────────────

export function downloadFile(content, filename) {
  const blob = new Blob([content], { type: 'text/plain' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
