import React from 'react'
import { Arrow, Ellipse, Group, Line, Rect, Text } from 'react-konva'
import { chordPillWidth } from '@/lib/boardGeometry'
import { isHiddenOnPages } from '@/lib/boardPages'
import type { CanvasLayer } from '@/types/canvas'

const DARK_INK_SET = new Set([
  '#1c1c1c',
  '#1e293b',
  '#2f312e',
  '#4a4a48',
  '#000000',
  '#000',
  '#111827',
  '#0f172a',
  '#374151',
  '#1a1a18',
  '#1f1f1d',
  // Section headings, structure lines and comments written by the song builders
  '#4a5248',
  '#6f6d66',
  '#7e6a3a',
])
const LIGHT_INK_SET = new Set([
  '#ffffff',
  '#fff',
  '#f8fafc',
  '#f1f5f9',
  '#f1f2eb',
  '#faf9f6',
  '#e2e8f0',
])
const CHORD_INK_SET = new Set(['#2563eb', '#2e8fa8', '#354659'])

export function resolveAdaptiveColor(
  rawColor: string | undefined,
  isDark: boolean,
  fallbackLight = '#2F312E',
  fallbackDark = '#F1F2EB'
): string {
  const c = (rawColor || '').toLowerCase()
  if (!c) return isDark ? fallbackDark : fallbackLight
  if (isDark && DARK_INK_SET.has(c)) return fallbackDark
  if (!isDark && LIGHT_INK_SET.has(c)) return fallbackLight
  return rawColor!
}

interface BoardLayerNodeProps {
  layer: CanvasLayer
  isDark: boolean
  /** Text of a chord or a song title in the key that is heard */
  label?: string
  isSelected?: boolean
  isEditing?: boolean
  /** Drops shadows, which only look like smudges on paper */
  isPrint?: boolean
  /** Konva event handlers; omit for a static drawing (PDF export) */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  interaction?: Record<string, any>
}

/** Draws one board layer. The editor, Live mode and the PDF export all use this same component. */
export function BoardLayerNode({
  layer,
  isDark,
  label,
  isSelected = false,
  isEditing = false,
  isPrint = false,
  interaction,
}: BoardLayerNodeProps) {
  if (isHiddenOnPages(layer)) return null

  const { content } = layer
  const base = {
    id: `layer-${layer.id}`,
    x: layer.x || 0,
    y: layer.y || 0,
    rotation: layer.rotation || 0,
    listening: false,
    ...interaction,
  }

  if (layer.type === 'TEXT') {
    return (
      <Text
        {...base}
        text={isEditing ? '' : (label ?? content.text) || ''}
        fontSize={content.fontSize || 18}
        lineHeight={content.lineHeight || 1.6}
        fill={resolveAdaptiveColor(content.fill, isDark)}
        fontFamily={content.fontFamily || 'Plus Jakarta Sans'}
        fontStyle={content.fontStyle || 'normal'}
      />
    )
  }

  if (layer.type === 'CHORD') {
    const chord = label ?? content.chord ?? ''
    const usesDefaultInk = !content.fill || CHORD_INK_SET.has(content.fill.toLowerCase())
    const fill = usesDefaultInk
      ? isDark
        ? '#9BB4CC'
        : '#354659'
      : resolveAdaptiveColor(content.fill, isDark, '#354659', '#9BB4CC')
    const fontSize = content.fontSize || 22

    return (
      <Group {...base}>
        {!isEditing && (
          <>
            <Rect
              x={-8}
              y={-4}
              width={chordPillWidth(chord, fontSize)}
              height={fontSize * 1.45}
              cornerRadius={10}
              fill={isDark ? 'rgba(155, 180, 204, 0.14)' : 'rgba(53, 70, 89, 0.08)'}
              stroke={
                isSelected
                  ? isDark
                    ? '#F2F1EC'
                    : '#1F1F1D'
                  : isDark
                    ? 'rgba(155, 180, 204, 0.28)'
                    : 'rgba(53, 70, 89, 0.2)'
              }
              strokeWidth={isSelected ? 1.8 : 1}
            />
            <Text
              text={chord}
              fontSize={fontSize}
              fill={fill}
              fontFamily={content.fontFamily || 'JetBrains Mono'}
              fontStyle={content.fontStyle || 'bold'}
            />
          </>
        )}
      </Group>
    )
  }

  if (layer.type === 'SHAPE') {
    const w = layer.width || 0
    const h = layer.height || 0
    const stroke =
      isDark && content.strokeDark
        ? content.strokeDark
        : resolveAdaptiveColor(content.stroke, isDark, '#1e293b', '#e2e8f0')
    const shape = {
      ...base,
      stroke,
      strokeWidth: content.strokeWidth || 2.5,
      fill: isDark && content.fillDark ? content.fillDark : content.fill || 'transparent',
      ...(content.isSongCard && !isPrint
        ? {
            shadowColor: isDark ? 'rgba(0, 0, 0, 0.36)' : 'rgba(26, 26, 24, 0.08)',
            shadowBlur: 22,
            shadowOffsetY: 8,
          }
        : {}),
    }

    if (content.shapeType === 'rect') {
      return <Rect {...shape} width={w} height={h} cornerRadius={content.cornerRadius ?? 12} />
    }
    if (content.shapeType === 'ellipse') {
      return (
        <Ellipse
          {...shape}
          radiusX={Math.abs(w / 2)}
          radiusY={Math.abs(h / 2)}
          offsetX={-w / 2}
          offsetY={-h / 2}
        />
      )
    }
    if (content.shapeType === 'arrow') {
      return (
        <Arrow {...shape} points={[0, 0, w, h]} pointerLength={14} pointerWidth={14} fill={stroke} />
      )
    }
    return null
  }

  if (layer.type === 'DRAWING') {
    return (
      <Line
        {...base}
        rotation={0}
        points={content.points || []}
        stroke={
          content.isHighlighter
            ? content.stroke
            : resolveAdaptiveColor(content.stroke, isDark, '#1e293b', '#f1f5f9')
        }
        strokeWidth={content.strokeWidth || 4}
        tension={0.45}
        lineCap="round"
        lineJoin="round"
        globalCompositeOperation={content.isEraser ? 'destination-out' : 'source-over'}
      />
    )
  }

  if (layer.type === 'NOTE') {
    const w = layer.width || 180
    const h = layer.height || 160
    return (
      <Group {...base}>
        <Rect
          width={w}
          height={h}
          fill={content.fill || '#FEF08A'}
          shadowEnabled={!isPrint}
          shadowColor={isDark ? 'rgba(0,0,0,0.45)' : 'rgba(15,23,42,0.12)'}
          shadowBlur={18}
          shadowOffsetY={6}
          cornerRadius={14}
          stroke={isSelected ? '#354659' : 'rgba(0,0,0,0.06)'}
          strokeWidth={isSelected ? 2 : 1}
        />
        <Text
          text={isEditing ? '' : content.text || ''}
          width={w - 24}
          height={h - 24}
          x={12}
          y={12}
          fontSize={content.fontSize || 14}
          lineHeight={1.5}
          fontFamily="Plus Jakarta Sans"
          fontStyle="500"
          fill="#1f2937"
          align="center"
          verticalAlign="middle"
        />
      </Group>
    )
  }

  // AUDIO layers are drawn as DOM cards by CanvasAudioOverlay
  return null
}
