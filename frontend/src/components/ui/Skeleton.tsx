import styles from './Skeleton.module.css'

export function Skeleton({
  width = '100%',
  height = 16,
  className = '',
}: {
  width?: string | number
  height?: number
  className?: string
}) {
  return (
    <span
      aria-hidden="true"
      className={`${styles.skeleton} ${className}`.trim()}
      style={{
        width: typeof width === 'number' ? `${width}px` : width,
        height: `${height}px`,
      }}
    />
  )
}
