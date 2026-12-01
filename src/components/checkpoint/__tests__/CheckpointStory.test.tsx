import { fireEvent, render, screen } from '@testing-library/react'
import { FullscreenChromeProvider, useFullscreenChromeHidden } from '@/components/layout/FullscreenChromeContext'
import { t } from '@/i18n'
import { describe, expect, it } from 'vitest'
import { CheckpointStory } from '../CheckpointStory'
import type { StoryCard } from '../storyCards'

const card = (key: StoryCard['key'], headline: string): StoryCard => ({
  key,
  eyebrow: key,
  headline,
  figure: null,
  bars: null,
  segments: null,
  summary: null,
  rows: [],
  note: null,
})

const CARDS = [card('where', 'First'), card('speed', 'Second'), card('next', 'Last')]

function tapAt(x: number) {
  const zone = screen.getByTestId('story-card')
  zone.getBoundingClientRect = () => ({ left: 0, top: 0, width: 300, height: 600, right: 300, bottom: 600, x: 0, y: 0, toJSON: () => ({}) })
  fireEvent.click(zone, { clientX: x })
}

const shown = () => screen.getByTestId('checkpoint-story').getAttribute('data-card')

describe('CheckpointStory', () => {
  it('steps forward on a tap right of the left third, and back on a tap inside it', () => {
    render(<CheckpointStory cards={CARDS} top="Checkpoint" close={null} details={null} />)
    tapAt(200)
    expect(shown()).toBe('speed')
    tapAt(250)
    expect(shown()).toBe('next')
    tapAt(250)
    expect(shown()).toBe('next')
    tapAt(50)
    expect(shown()).toBe('speed')
    tapAt(50)
    tapAt(50)
    expect(shown()).toBe('where')
  })

  it('hides the tab bar while the story shows, and gives it back once it goes', () => {
    let hidden = false
    function Probe() {
      hidden = useFullscreenChromeHidden()
      return null
    }
    const page = (story: boolean) => (
      <FullscreenChromeProvider>
        <Probe />
        {story && <CheckpointStory cards={CARDS} top="Checkpoint" close={null} details={null} />}
      </FullscreenChromeProvider>
    )
    const { rerender } = render(page(true))
    expect(hidden).toBe(true)
    rerender(page(false))
    expect(hidden).toBe(false)
  })

  it('names the next card in the tap line', () => {
    render(<CheckpointStory cards={CARDS} top="Checkpoint" close={null} details={null} />)
    expect(screen.getByTestId('story-next').textContent).toBe(t.checkpoint.story.tapFor(t.checkpoint.story.tapNames.speed!))
  })
})
