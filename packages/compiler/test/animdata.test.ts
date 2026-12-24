import { describe, expect, it } from 'vitest';
import {
  parseAnimDataXml,
  parseCreditNames,
  parseSpeciesCredits,
} from '../src/parser/animdata.js';
import { extractActionFrame } from '../src/anchor.js';

describe('@pokemon-desktop/compiler parser & anchor', () => {
  it('parses AnimData.xml and resolves CopyOf aliases', () => {
    const xml = `<?xml version="1.0" ?>
      <AnimData>
        <ShadowSize>2</ShadowSize>
        <Anims>
          <Anim>
            <Name>Walk</Name>
            <FrameWidth>32</FrameWidth>
            <FrameHeight>48</FrameHeight>
            <Durations><Duration>8</Duration><Duration>10</Duration></Durations>
          </Anim>
          <Anim>
            <Name>Twirl</Name>
            <CopyOf>Walk</CopyOf>
          </Anim>
        </Anims>
      </AnimData>`;

    const parsed = parseAnimDataXml(xml);
    expect(parsed.anims.get('Walk')?.frameCount).toBe(2);
    expect(parsed.anims.get('Twirl')?.sourceName).toBe('Walk');
    expect(parsed.anims.get('Twirl')?.frameWidth).toBe(32);
  });

  it('resolves PMDCollab credits and skips OLD entries', () => {
    const names = parseCreditNames('Name\tDiscordID\tContact\nAlice\t<@!123>\t@alice\n');
    const credits = parseSpeciesCredits(
      [
        '2020-01-01\tCHUNSOFT\tCUR\tUnspecified\tIdle,Walk',
        '2021-01-01\t<@!123>\tOLD\tPMDCollab_1\tSleep',
        '2023-01-01\t<@!123>\tCUR\tPMDCollab_1\tPose',
      ].join('\n'),
      names,
    );
    expect(credits).toEqual(['CHUNSOFT', 'Alice']);
  });

  it('handles 1-row sheets dynamically and anchors to Shadow.png white centroid', () => {
    const entry = {
      name: 'Sleep',
      sourceName: 'Sleep',
      frameWidth: 8,
      frameHeight: 8,
      durations: [30, 35],
      frameCount: 2,
    };

    const animData = new Uint8Array(16 * 8 * 4);
    // Opaque pixel in frame 1 at local (3, 4)
    const animIdx = (4 * 16 + (8 + 3)) * 4;
    animData[animIdx] = 50;
    animData[animIdx + 3] = 255;

    const shadowData = new Uint8Array(16 * 8 * 4);
    // White shadow pixel in frame 1 at local (4, 6)
    const shIdx = (6 * 16 + (8 + 4)) * 4;
    shadowData[shIdx] = 255;
    shadowData[shIdx + 1] = 255;
    shadowData[shIdx + 2] = 255;
    shadowData[shIdx + 3] = 255;

    // Request dirRow=6 on a 1-row sheet -> must clamp to row 0 without error
    const extracted = extractActionFrame(
      entry,
      {
        anim: { width: 16, height: 8, data: animData },
        shadow: { width: 16, height: 8, data: shadowData },
        offsets: null,
      },
      6,
      1,
    );

    expect(extracted.anchorX).toBe(4);
    expect(extracted.anchorY).toBe(6);
    expect(extracted.bbox).toEqual({ minX: 3, maxX: 3, minY: 4, maxY: 4 });
  });
});
