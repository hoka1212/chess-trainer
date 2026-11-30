import { lazy, Suspense } from 'react'
import { createHashRouter, RouterProvider } from 'react-router'
import { Layout } from './components/Layout'
const DashboardPage = lazy(() => import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage })))
const AcademyPage = lazy(() => import('./pages/AcademyPage').then((m) => ({ default: m.AcademyPage })))
const LessonPage = lazy(() => import('./pages/AcademyPage').then((m) => ({ default: m.LessonPage })))
const ToolsPage = lazy(() => import('./pages/ToolsPage').then((m) => ({ default: m.ToolsPage })))
const PracticePage = lazy(() => import('./pages/PracticePage').then((m) => ({ default: m.PracticePage })))
const CoordinatesPage = lazy(() => import('./pages/CoordinatesPage').then((m) => ({ default: m.CoordinatesPage })))
const CoursePage = lazy(() => import('./pages/CoursePage').then((m) => ({ default: m.CoursePage })))
const OpeningStudioPage = lazy(() => import('./pages/OpeningStudioPage').then((m) => ({ default: m.OpeningStudioPage })))
const StrategyPage = lazy(() => import('./pages/StrategyPage').then((m) => ({ default: m.StrategyPage })))
const PersonalPracticePage = lazy(() => import('./pages/PersonalPracticePage').then((m) => ({ default: m.PersonalPracticePage })))
const EditorPage = lazy(() => import('./pages/EditorPage').then((m) => ({ default: m.EditorPage })))
const OpeningsPage = lazy(() => import('./pages/OpeningsPage').then((m) => ({ default: m.OpeningsPage })))
const PlayPage = lazy(() => import('./pages/PlayPage').then((m) => ({ default: m.PlayPage })))
const SettingsPage = lazy(() => import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage })))
const TrainerPage = lazy(() => import('./pages/TrainerPage').then((m) => ({ default: m.TrainerPage })))
const ReviewPage = lazy(() => import('./pages/ReviewPage').then((m) => ({ default: m.ReviewPage })))
const EndgamesPage = lazy(() => import('./pages/EndgamesPage').then((m) => ({ default: m.EndgamesPage })))

// Хэш-роутинг: приложение работает на любом статическом хостинге (в т.ч. GitHub Pages в подпапке).
const router = createHashRouter([
  {
    errorElement: (
      <main className="site-main">
        <div className="work-page">
          <section className="work-panel work-empty" aria-labelledby="page-error-title">
            <h1 id="page-error-title">Страница не загрузилась</h1>
            <p>Обновите страницу, чтобы продолжить с этого же раздела.</p>
            <button type="button" className="work-button" onClick={() => window.location.reload()}>
              Обновить страницу
            </button>
          </section>
        </div>
      </main>
    ),
    element: (
      <Suspense
        fallback={
          <div className="page-loading" role="status">
            Подготавливаем доску…
          </div>
        }
      >
        <Layout />
      </Suspense>
    ),
    children: [
      { index: true, element: <DashboardPage /> },
      { path: 'learn', element: <AcademyPage /> },
      { path: 'learn/:lessonId', element: <LessonPage /> },
      { path: 'practice', element: <PracticePage /> },
      { path: 'practice/mine', element: <PersonalPracticePage /> },
      { path: 'strategy', element: <StrategyPage /> },
      { path: 'strategy/:lessonId', element: <StrategyPage /> },
      { path: 'tools', element: <ToolsPage /> },
      { path: 'review', element: <ReviewPage /> },
      { path: 'endgames', element: <EndgamesPage /> },
      { path: 'coordinates', element: <CoordinatesPage /> },
      { path: 'openings', element: <OpeningsPage /> },
      { path: 'openings/new', element: <EditorPage /> },
      { path: 'openings/:courseId', element: <OpeningStudioPage /> },
      { path: 'openings/:courseId/lines', element: <CoursePage /> },
      { path: 'openings/:courseId/edit', element: <EditorPage /> },
      { path: 'openings/:courseId/train', element: <TrainerPage /> },
      { path: 'play', element: <PlayPage /> },
      { path: 'settings', element: <SettingsPage /> },
      { path: '*', element: <DashboardPage /> },
    ],
  },
])

export default function App() {
  return <RouterProvider router={router} />
}
