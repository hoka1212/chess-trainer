export function MotionTitle({ as: Heading = 'h1', id, children }: { as?: 'h1' | 'h2'; id?: string; children: string }) {
  return <Heading id={id} className="motion-title" aria-label={children}><TitleLetters>{children}</TitleLetters></Heading>
}

export function TitleLetters({ children }: { children: string }) {
  return children.split(' ').map((word, wordIndex) => (
    <span className="motion-title-group" aria-hidden="true" key={wordIndex}>
      {wordIndex > 0 && ' '}
      <span className="motion-title-word">
        {Array.from(word, (letter, index) => (
          <span key={index} className="motion-title-letter"><span>{letter}</span></span>
        ))}
      </span>
    </span>
  ))
}
