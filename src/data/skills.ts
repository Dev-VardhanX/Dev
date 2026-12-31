import {
  siKotlin, siAndroidstudio, siJetpackcompose, siFirebase, siGradle, siSqlite,
  siPython, siPytorch, siTensorflow, siNumpy, siPandas, siScikitlearn,
  siHtml5, siCss, siJavascript, siTypescript, siReact, siNodedotjs,
  type SimpleIcon,
} from 'simple-icons';

// Illustrative only. Replace these entries with Dev Vardhan's confirmed skills.
type Skill = [label: string, icon: SimpleIcon, color?: string];

export const sampleSkills: Record<string, Skill[]> = {
  android: [
    ['Kotlin', siKotlin], ['Jetpack Compose', siJetpackcompose, '#2865bc'],
    ['Android Studio', siAndroidstudio, '#168653'], ['Firebase', siFirebase, '#ef671d'],
    ['SQLite', siSqlite, '#1671a4'], ['Gradle', siGradle, '#14575c'],
  ],
  ai: [
    ['Python', siPython], ['PyTorch', siPytorch], ['TensorFlow', siTensorflow],
    ['NumPy', siNumpy], ['pandas', siPandas], ['scikit-learn', siScikitlearn, '#cc650b'],
  ],
  web: [
    ['HTML', siHtml5], ['CSS', siCss], ['JavaScript', siJavascript, '#785a06'],
    ['React', siReact, '#087b9b'], ['TypeScript', siTypescript], ['Node.js', siNodedotjs, '#367631'],
  ],
};
