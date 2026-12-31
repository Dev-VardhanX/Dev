import {
  siKotlin, siJetpackcompose, siMaterialdesign, siOpenjdk, siC,
  siPython, siPytorch, siTensorflow, siNumpy, siPandas, siScikitlearn,
  siHtml5, siCss, siJavascript, siTypescript, siReact, siNodedotjs,
  type SimpleIcon,
} from 'simple-icons';

type Skill = [label: string, icon: Pick<SimpleIcon, 'path' | 'hex'>, color?: string];

// Layers, local storage and HTTP requests for tools without brand icons.
const layers = { hex: 'CE7419', path: 'M12 1 24 7 12 13 0 7ZM0 12l3-1.5 9 4.5 9-4.5 3 1.5-12 6ZM0 17l3-1.5 9 4.5 9-4.5 3 1.5-12 6Z' };
const database = { hex: '118684', path: 'M2 5a10 4 0 1 0 20 0 10 4 0 1 0-20 0M2 8.5c4 3.4 16 3.4 20 0V12c0 5.3-20 5.3-20 0ZM2 15.5c4 3.4 16 3.4 20 0V19c0 5.3-20 5.3-20 0Z' };
const requests = { hex: 'B93F74', path: 'M2 5h14l-3-3 2-2 7 7-6 6-2-2 2-2H2ZM22 19H8l3 3-2 2-7-7 6-6 2 2-2 2h14Z' };

export const skills: Record<string, Skill[]> = {
  android: [
    ['Kotlin', siKotlin], ['Jetpack Compose', siJetpackcompose, '#2865bc'],
    ['Material 3', siMaterialdesign, '#168653'], ['MVVM', layers],
    ['Room', database], ['Retrofit', requests],
  ],
  languages: [
    ['Kotlin', siKotlin], ['Java', siOpenjdk, '#cb4c28'],
    ['Python', siPython], ['C', siC, '#2865bc'],
  ],
  // AI/ML and Web Development still use sample content.
  ai: [
    ['Python', siPython], ['PyTorch', siPytorch], ['TensorFlow', siTensorflow],
    ['NumPy', siNumpy], ['pandas', siPandas], ['scikit-learn', siScikitlearn, '#cc650b'],
  ],
  web: [
    ['HTML', siHtml5], ['CSS', siCss], ['JavaScript', siJavascript, '#785a06'],
    ['React', siReact, '#087b9b'], ['TypeScript', siTypescript], ['Node.js', siNodedotjs, '#367631'],
  ],
};
