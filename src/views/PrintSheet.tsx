import type { ComponentChildren } from 'preact';
import { useCharacter } from '../store';
import {
  getFrame,
  getWeapon,
  getSystem,
  getSkill,
  getTalent,
  getTag,
  getCoreBonus,
  type LancerTag,
} from '../game-data';

// Printable sheet styled after a typeset Lancer mech sheet. Use the browser's
// Print → "Save as PDF"; layout and page rules live under `.ps` in index.css.

function Stat({ label, value, note }: { label: string; value: string | number; note?: string }) {
  return (
    <div class="ps-stat">
      <div class="ps-stat-label">{label}</div>
      <div class="ps-stat-value">
        {value}
        {note && <span class="ps-note">{note}</span>}
      </div>
    </div>
  );
}

function Card({
  title,
  kind,
  children,
}: {
  title: string;
  kind?: string;
  children: ComponentChildren;
}) {
  return (
    <div class="ps-card">
      <div class="ps-card-head">
        <span>{title}</span>
        {kind && <span class="ps-card-kind">{kind}</span>}
      </div>
      <div class="ps-card-body">{children}</div>
    </div>
  );
}

function Html({ html }: { html?: string }) {
  if (!html) return null;
  return <div class="ps-html" dangerouslySetInnerHTML={{ __html: html }} />;
}

function tagLabel(t: LancerTag): string {
  const def = getTag(t.id);
  const val = t.val !== undefined ? String(t.val) : '';
  return def ? def.name.replace(/{VAL}/g, val) : t.id.replace('tg_', '').replace(/_/g, ' ');
}

function Tags({ tags }: { tags?: LancerTag[] }) {
  if (!tags?.length) return null;
  return (
    <>
      {tags.map((t) => (
        <span key={t.id} class="ps-tag">
          {tagLabel(t)}
        </span>
      ))}
    </>
  );
}

function signed(n: number): string {
  return n >= 0 ? `+${n}` : String(n);
}

export function PrintSheet() {
  const { character, derived: d } = useCharacter();
  const { meta, pilot, mech } = character;
  const frame = getFrame(mech.frameId);
  const fs = frame?.stats;

  const mountedWeapons = mech.mounts.flatMap((m, mi) =>
    m.weapons
      .filter((id): id is string => !!id)
      .map((id) => ({ mount: frame?.mounts[mi] ?? '', weapon: getWeapon(id) })),
  );
  const installedSystems = mech.systems.map(getSystem).filter((s) => !!s);
  const usedSp = installedSystems.reduce((acc, s) => acc + s.sp, 0);

  // Licenses implied by the build: highest LL needed from each licensed source
  const licenses = new Map<string, number>();
  const addLicense = (name: string | undefined, ll: number | undefined) => {
    if (!name || !ll) return;
    licenses.set(name, Math.max(licenses.get(name) ?? 0, ll));
  };
  if (frame && frame.license_level > 0) addLicense(frame.name, frame.license_level);
  mountedWeapons.forEach(({ weapon }) => addLicense(weapon?.license, weapon?.license_level));
  installedSystems.forEach((s) => addLicense(s.license, s.license_level));

  const hase = [
    { label: 'Hull', val: pilot.hull },
    { label: 'Agility', val: pilot.agility },
    { label: 'Systems', val: pilot.systems },
    { label: 'Engineering', val: pilot.engineering },
  ];

  return (
    <div class="ps">
      <div class="ps-toolbar">
        <a href="#data" class="btn btn-ghost btn-sm font-mono">
          ← Back
        </a>
        <button class="btn btn-primary btn-sm font-mono" onClick={() => window.print()}>
          Print / Save PDF
        </button>
      </div>

      <article class="ps-page">
        <h1 class="ps-h1">{meta.callsign || 'Pilot'}</h1>
        {(meta.name || meta.background) && (
          <p class="ps-sub">{[meta.name, meta.background].filter(Boolean).join(' · ')}</p>
        )}

        <h2 class="ps-h2">Pilot stats</h2>
        <div class="ps-grid ps-cols-3">
          <Stat label="License level" value={pilot.ll} note={`Grit ${signed(d.grit)}`} />
          <Stat label="HP" value={d.pilotHpMax} note={`6 + ${d.grit}`} />
          <Stat label="Armor" value={pilot.armor} />
          <Stat label="Evasion" value={d.pilotEvasion} />
          <Stat label="E-Defense" value={d.pilotEdef} />
          <Stat label="Speed" value={d.pilotSpeed} />
        </div>

        {pilot.skills.length > 0 && (
          <>
            <h3 class="ps-h3">Skill triggers</h3>
            <div class="ps-grid ps-cols-4">
              {pilot.skills.map(({ id, bonus }) => (
                <div key={id} class="ps-skill">
                  <div class="ps-skill-bonus">{signed(bonus)}</div>
                  <div>{getSkill(id)?.name ?? id}</div>
                </div>
              ))}
            </div>
          </>
        )}

        {pilot.talents.length > 0 && (
          <>
            <h2 class="ps-h2">Talents</h2>
            {pilot.talents.map(({ id, rank }) => {
              const talent = getTalent(id);
              if (!talent) return null;
              return (
                <Card key={id} title={talent.name} kind={`Rank ${'I'.repeat(rank)}`}>
                  {talent.ranks.slice(0, rank).map((r) => (
                    <div key={r.name} class="ps-entry">
                      <strong>{r.name}:</strong> <Html html={r.description} />
                    </div>
                  ))}
                </Card>
              );
            })}
          </>
        )}
      </article>

      <article class="ps-page">
        <h1 class="ps-h1">{mech.name || frame?.name || 'Mech'}</h1>
        {frame && (
          <p class="ps-sub">
            {frame.source} {frame.name}
          </p>
        )}

        {licenses.size > 0 && (
          <>
            <h2 class="ps-h2">Licenses</h2>
            <div class="ps-grid ps-cols-4">
              {[...licenses].map(([name, ll]) => (
                <Stat key={name} label={name} value={`LL ${ll}`} />
              ))}
            </div>
          </>
        )}

        <h2 class="ps-h2">Mech skills</h2>
        <div class="ps-grid ps-cols-4">
          {hase.map(({ label, val }) => (
            <Stat key={label} label={label} value={val} />
          ))}
        </div>

        <h2 class="ps-h2">Stats</h2>
        <div class="ps-grid ps-cols-4">
          <Stat label="Size" value={d.mechSize} />
          <Stat label="Armor" value={d.mechArmor} />
          <Stat
            label="HP"
            value={d.mechHpMax}
            note={fs ? `${fs.hp} + ${d.grit} + ${pilot.hull * 2}` : undefined}
          />
          <Stat label="SP" value={d.mechSp} />
          <Stat
            label="Heat cap"
            value={d.mechHeatCap}
            note={fs ? `${fs.heatcap} + ${pilot.engineering}` : undefined}
          />
          <Stat label="Repair cap" value={d.mechRepairCap} />
          <Stat label="Speed" value={d.mechSpeed} />
          <Stat label="Evasion" value={d.mechEvasion} />
          <Stat label="E-Defense" value={d.mechEdef} />
          <Stat label="Attack" value={signed(d.mechAttack)} />
          <Stat label="Tech attack" value={signed(d.mechTechAttack)} />
          <Stat label="Save target" value={d.mechSave} />
          <Stat label="Sensors" value={d.mechSensors} />
          <Stat label="Structure" value={fs?.structure ?? 4} />
          <Stat label="Stress" value={fs?.stress ?? 4} />
        </div>

        {frame && (
          <>
            <h2 class="ps-h2">Frame</h2>
            {frame.traits.map((t) => (
              <Card key={t.name} title={t.name} kind="Trait">
                <Html html={t.description} />
              </Card>
            ))}
            <Card title={frame.core_system.name} kind="Core system">
              {frame.core_system.passive_name && (
                <div class="ps-entry">
                  <strong>{frame.core_system.passive_name}:</strong>{' '}
                  <Html html={frame.core_system.passive_effect} />
                </div>
              )}
              <div class="ps-entry">
                <strong>{frame.core_system.active_name}</strong>{' '}
                <span class="ps-tag">{frame.core_system.activation}</span>
                <Html html={frame.core_system.active_effect} />
              </div>
            </Card>
          </>
        )}

        {(mech.coreBonuses ?? []).map((id) => {
          const cb = getCoreBonus(id);
          if (!cb) return null;
          return (
            <Card key={id} title={cb.name} kind="Core bonus">
              <Html html={cb.effect} />
            </Card>
          );
        })}

        {mountedWeapons.length > 0 && (
          <>
            <h2 class="ps-h2">Weapons</h2>
            {mountedWeapons.map(({ mount, weapon }, i) =>
              weapon ? (
                <Card key={i} title={weapon.name} kind={`${mount} mount · ${weapon.mount}`}>
                  <div class="ps-entry">
                    <span class="ps-tag ps-tag-type">{weapon.type}</span>
                    <Tags tags={weapon.tags} />
                    {weapon.range?.map((r) => (
                      <span key={r.type} class="ps-meta">
                        {r.type} {r.val}
                      </span>
                    ))}
                    {weapon.damage?.map((dm) => (
                      <span key={dm.type} class="ps-meta">
                        {dm.val} {dm.type}
                      </span>
                    ))}
                  </div>
                  <Html html={weapon.effect} />
                  {weapon.on_attack && (
                    <div class="ps-entry">
                      <strong>On attack:</strong> <Html html={weapon.on_attack} />
                    </div>
                  )}
                  {weapon.on_hit && (
                    <div class="ps-entry">
                      <strong>On hit:</strong> <Html html={weapon.on_hit} />
                    </div>
                  )}
                  {weapon.on_crit && (
                    <div class="ps-entry">
                      <strong>On crit:</strong> <Html html={weapon.on_crit} />
                    </div>
                  )}
                </Card>
              ) : null,
            )}
          </>
        )}

        {installedSystems.length > 0 && (
          <>
            <h2 class="ps-h2">
              Systems{' '}
              <span class="ps-note">
                ({usedSp} / {d.mechSp} SP)
              </span>
            </h2>
            {installedSystems.map((s) => (
              <Card key={s.id} title={s.name} kind={`${s.sp} SP`}>
                {s.tags && s.tags.length > 0 && (
                  <div class="ps-entry">
                    <Tags tags={s.tags} />
                  </div>
                )}
                <Html html={s.effect} />
                {s.passive_name && (
                  <div class="ps-entry">
                    <strong>{s.passive_name}:</strong> <Html html={s.passive_effect} />
                  </div>
                )}
              </Card>
            ))}
          </>
        )}
      </article>
    </div>
  );
}
