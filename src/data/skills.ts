import {
  siKotlin, siJetpackcompose, siMaterialdesign, siC,
  siPython, siNumpy, siPandas,
  siReact, siTypescript, siVite,
  siGit, siGithub, siSupabase, siFirebase, siCloudinary,
  type SimpleIcon,
} from 'simple-icons';

// https://github.com/devicons/devicon/blob/master/icons/java/java-original.svg
import javaLogo from '../java.svg';

type Skill = [label: string, icon: Pick<SimpleIcon, 'path' | 'hex'> | string, color?: string];

// Layers, local storage and HTTP requests for tools without brand icons.
const layers = { hex: 'CE7419', path: 'M12 1 24 7 12 13 0 7ZM0 12l3-1.5 9 4.5 9-4.5 3 1.5-12 6ZM0 17l3-1.5 9 4.5 9-4.5 3 1.5-12 6Z' };
const database = { hex: '118684', path: 'M2 5a10 4 0 1 0 20 0 10 4 0 1 0-20 0M2 8.5c4 3.4 16 3.4 20 0V12c0 5.3-20 5.3-20 0ZM2 15.5c4 3.4 16 3.4 20 0V19c0 5.3-20 5.3-20 0Z' };
const requests = { hex: 'B93F74', path: 'M2 5h14l-3-3 2-2 7 7-6 6-2-2 2-2H2ZM22 19H8l3 3-2 2-7-7 6-6 2 2-2 2h14Z' };

const plot = { hex: '147c65', path: 'M2 2h2v18h18v2H2z M5 15l5-7 5 4 5-9 2 1-6.4 11.5-5.2-4.2-3.6 5z' };

export const skills: Record<string, Skill[]> = {
  android: [
    ['Kotlin', siKotlin], ['Jetpack Compose', siJetpackcompose, '#2865bc'],
    ['Material 3', siMaterialdesign, '#168653'], ['MVVM', layers],
    ['Room', database], ['Retrofit', requests],
  ],
  languages: [
    ['Kotlin', siKotlin], ['Java', javaLogo],
    ['Python', siPython], ['C', siC, '#2865bc'],
  ],
  ai: [
    ['NumPy', siNumpy], ['pandas', siPandas], ['Matplotlib', plot],
  ],
  web: [
    ['React', siReact, '#087b9b'], ['TypeScript', siTypescript], ['Vite', siVite, '#7044cc'],
  ],
  tools: [
    ['Git', siGit], ['GitHub', siGithub], ['Supabase', siSupabase, '#168653'],
    ['Firebase', siFirebase, '#d95013'], ['Cloudinary', siCloudinary, '#3456db'],
  ],
};
