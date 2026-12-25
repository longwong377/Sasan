// How light behaves in skin and in hair. In skin it soaks in, wanders, and comes out red a little way off, so shadows on a face end in a warm edge and thin parts glow with the sun behind them.
import * as THREE from 'three/webgpu';
import { diffuseColor, float, metalness, mix, normalView, normalViewGeometry, positionViewDirection, specularColor, specularColorBlended, specularF90, vec3 } from 'three/tsl';

class SkinLight extends (THREE as any).PhysicalLightingModel {
  constructor(private deep: any, private thin: any, ...rest: boolean[]) { super(...rest); }
  direct(p: any, builder: any) {
    super.direct(p, builder); const { lightDirection: L, lightColor, reflectedLight } = p, hard = (normalView as any).dot(L).clamp(), soft = (normalViewGeometry as any).dot(L), under = soft.mul(0.55).add(hard.mul(0.45));
    // Red travels furthest: its share of the light bends round the form, green and blue stay nearly where they fell.
    const red = under.add(0.42).div(1.42).clamp().pow(1.5).sub(hard).max(0), green = under.add(0.12).div(1.12).clamp().pow(1.3).sub(hard).max(0), through = (positionViewDirection as any).dot(L.add((normalViewGeometry as any).mul(0.25)).normalize().negate()).clamp().pow(3).mul(this.thin).mul(1.6);
    reflectedLight.directDiffuse.addAssign((lightColor as any).mul(this.deep).mul(vec3(red.mul(0.34), green.mul(0.14), green.mul(0.09)).add(vec3(0.95, 0.20, 0.08).mul(through))).mul(float(1 / Math.PI)));
  }
}
/** A physical material lit like skin. `deep`: colour under the surface, `thin`: 0..1 where light gets right through. */
export class SkinMaterial extends THREE.MeshPhysicalNodeMaterial {
  static get type() { return 'SkinMaterial'; }
  deepNode: any = vec3(0.4, 0.2, 0.15); thinNode: any = float(0);
  setupLightingModel() { return new SkinLight(this.deepNode, this.thinNode, this.useClearcoat, this.useSheen, false, false, false, false) as any; }
}
/** Hair: every strand is a thin mirror rolled into a tube, so the light lies across a head of hair as a band, white near the tip of the strand and in the hair's own colour behind it. */
class HairLight extends (THREE as any).PhysicalLightingModel {
  constructor(private m: HairMaterial) { super(false, false); }
  direct({ lightDirection: L, lightColor, reflectedLight }: any) {
    const V: any = positionViewDirection, N = this.m.softNode, T = this.m.strandNode, H = L.add(V).normalize(), fall = N.dot(L).add(0.30).div(1.30).clamp(), lobe = (shift: number, n: number) => { const d = T.add(N.mul(shift)).normalize().dot(H); return float(1).sub(d.mul(d)).max(0).sqrt().pow(n); }, along = T.dot(L), round = float(1).sub(along.mul(along)).max(0).sqrt();
    reflectedLight.directDiffuse.addAssign(lightColor.mul(this.m.bodyNode).mul(fall.mul(round.mul(0.55).add(0.45)).add(V.dot(L.negate()).clamp().pow(5).mul(0.55))).mul(1 / Math.PI));
    reflectedLight.directSpecular.addAssign(lightColor.mul(fall).mul(this.m.glossNode).mul(vec3(0.052, 0.050, 0.047).mul(lobe(-0.10, 60)).add(this.m.bodyNode.mul(1.5).add(0.006).mul(lobe(0.16, 12)))));
  }
}
/** Wool, leather, earth: most of what would shine is lost between the fibres and grains, so dark things stay dark in the sun. `sheen` is the share that is left; iron keeps all of it. */
export class Matte extends THREE.MeshStandardNodeMaterial {
  static get type() { return 'Matte'; }
  sheen = 0.36;
  setupSpecular() { const k: any = mix(float(this.sheen), float(1), metalness as any), f0: any = vec3(0.04).mul(k); (specularColor as any).assign(f0); (specularColorBlended as any).assign(mix(f0, (diffuseColor as any).rgb, metalness as any)); (specularF90 as any).assign(k); }
}
export class HairMaterial extends THREE.MeshPhysicalNodeMaterial {
  static get type() { return 'HairMaterial'; }
  strandNode: any = vec3(0, 1, 0); softNode: any = vec3(0, 0, 1); bodyNode: any = vec3(0.02); glossNode: any = float(1);
  setupLightingModel() { return new HairLight(this) as any; }
}
