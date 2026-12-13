import {
  Camera,
  CircleCheck,
  Copy,
  Eye,
  ImageUp,
  Info,
  Moon,
  OctagonAlert,
  Sun,
  TriangleAlert,
  type IconNode,
} from 'lucide';

/** Every icon the site uses. Add new ones here, so only these end up in the bundle. */
export const iconNodes = {
  camera: Camera,
  'circle-check': CircleCheck,
  copy: Copy,
  eye: Eye,
  'image-up': ImageUp,
  info: Info,
  moon: Moon,
  'octagon-alert': OctagonAlert,
  sun: Sun,
  'triangle-alert': TriangleAlert,
} satisfies Record<string, IconNode>;

export type IconName = keyof typeof iconNodes;

export const isIconName = (name: string): name is IconName => Object.hasOwn(iconNodes, name);

/** Attributes of the outer svg. Icons are decorative: the text next to them has the meaning. */
export function iconAttributes(size = 20) {
  return {
    class: 'icon',
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': 1.75,
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
    'aria-hidden': 'true',
  };
}

const SVG = 'http://www.w3.org/2000/svg';

/** Creates a Lucide icon with DOM methods, so it works with Trusted Types. */
export function icon(name: IconName, size = 20): SVGSVGElement {
  const svg = document.createElementNS(SVG, 'svg');
  setAttributes(svg, iconAttributes(size));
  for (const [tag, attrs] of iconNodes[name]) {
    const child = document.createElementNS(SVG, tag);
    setAttributes(child, attrs);
    svg.append(child);
  }
  return svg;
}

function setAttributes(element: Element, attrs: object) {
  for (const [name, value] of Object.entries(attrs)) element.setAttribute(name, String(value));
}
