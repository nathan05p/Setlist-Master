const fs = require('fs');
const path = require('path');

const boardPath = path.join(__dirname, 'src/components/canvas/CanvasBoard.tsx');
let code = fs.readFileSync(boardPath, 'utf8');

// 1. Add Arrow and Ellipse to imports
code = code.replace(
  "import { Stage, Layer, Text, Rect, Line, Group, Transformer } from 'react-konva'",
  "import { Stage, Layer, Text, Rect, Line, Group, Transformer, Ellipse, Arrow } from 'react-konva'"
);

// 2. Add gridSnap from useCanvasStore
code = code.replace(
  "pencilSize,\n    pencilColor\n  } = useCanvasStore()",
  "pencilSize,\n    pencilColor,\n    gridSnap\n  } = useCanvasStore()"
);

// 3. Grid snap logic in handleDragEnd and handleDragMove
const gridSnapCode = `
    if (gridSnap) {
      dx = Math.round((layer.x + dx) / 20) * 20 - layer.x;
      dy = Math.round((layer.y + dy) / 20) * 20 - layer.y;
    }
`;
code = code.replace(
  /const dx = node.x\(\) - layer\.x\s+const dy = node.y\(\) - layer\.y/g,
  "let dx = node.x() - layer.x;\n    let dy = node.y() - layer.y;\n" + gridSnapCode
);

// 4. Grid snap in new nodes
const snap = (v) => `(gridSnap ? Math.round(${v} / 20) * 20 : ${v})`;

// 5. handleMouseDown - add shapes and highlighter
const mouseDownReplace = `
    if (currentTool === 'pencil' || currentTool === 'eraser' || currentTool === 'highlighter' || currentTool.startsWith('shape-')) {
      isDrawing.current = true
      const stage = e.target.getStage()
      if (!stage) return

      const point = stage.getPointerPosition()!
      const newLayerId = Math.random().toString(36).substring(2, 9)
      currentLineId.current = newLayerId
      
      const absoluteX = (point.x - stagePosition.x) / stageScale
      const absoluteY = (point.y - stagePosition.y) / stageScale

      const snapX = gridSnap ? Math.round(absoluteX / 20) * 20 : absoluteX
      const snapY = gridSnap ? Math.round(absoluteY / 20) * 20 : absoluteY

      if (currentTool.startsWith('shape-')) {
        addLayer({
          id: newLayerId,
          song_id: activeBoardId,
          type: 'SHAPE',
          content: { 
            shapeType: currentTool.replace('shape-', ''),
            stroke: pencilColor,
            strokeWidth: pencilSize,
            fill: 'transparent'
          },
          x: snapX,
          y: snapY,
          width: 0,
          height: 0,
          rotation: 0,
          z_index: layers.length,
          is_locked: false,
        })
      } else {
        addLayer({
          id: newLayerId,
          song_id: activeBoardId,
          type: 'DRAWING',
          content: { 
            points: [absoluteX, absoluteY], 
            stroke: currentTool === 'highlighter' ? pencilColor + '66' : pencilColor, // 66 is ~40% opacity hex
            strokeWidth: currentTool === 'highlighter' ? pencilSize * 3 : pencilSize,
            isEraser: currentTool === 'eraser',
            isHighlighter: currentTool === 'highlighter'
          },
          x: absoluteX, // Drawing shouldn't snap strictly to grid at start otherwise it jumps
          y: absoluteY,
          rotation: 0,
          z_index: layers.length,
          is_locked: false,
        })
      }
    } else if (currentTool === 'chord-stamp') {
      const stage = e.target.getStage()
      if (!stage) return
      const point = stage.getPointerPosition()!
      const absoluteX = (point.x - stagePosition.x) / stageScale
      const absoluteY = (point.y - stagePosition.y) / stageScale
      const snapX = gridSnap ? Math.round(absoluteX / 20) * 20 : absoluteX
      const snapY = gridSnap ? Math.round(absoluteY / 20) * 20 : absoluteY

      addLayer({
        id: Math.random().toString(36).substring(2, 9),
        song_id: activeBoardId,
        type: 'CHORD',
        rotation: 0,
        z_index: layers.length,
        x: snapX,
        y: snapY,
        is_locked: false,
        content: {
          chord: 'C',
          display_format: 'letters',
          fontSize: 24,
          fill: '#3b82f6',
          fontFamily: 'Inter',
        }
      })
    } else if (currentTool === 'text') {`;

code = code.replace(
  /if \(currentTool === 'pencil' \|\| currentTool === 'eraser'\) \{[\s\S]*?\} else if \(currentTool === 'text'\) \{/,
  mouseDownReplace
);

// 6. handleMouseMove - update shapes width/height
const mouseMoveReplace = `
    if (!isDrawing.current || !currentLineId.current) return

    const lineLayer = layers.find(l => l.id === currentLineId.current)
    if (!lineLayer) return

    if (lineLayer.type === 'DRAWING') {
      const newPoints = [...lineLayer.content.points, absoluteX, absoluteY]
      updateLayer(currentLineId.current, {
        content: { ...lineLayer.content, points: newPoints }
      })
    } else if (lineLayer.type === 'SHAPE') {
      const newWidth = absoluteX - lineLayer.x
      const newHeight = absoluteY - lineLayer.y
      updateLayer(currentLineId.current, {
        width: gridSnap ? Math.round(newWidth / 20) * 20 : newWidth,
        height: gridSnap ? Math.round(newHeight / 20) * 20 : newHeight
      })
    }`;

code = code.replace(
  /if \(!isDrawing\.current \|\| \(currentTool !== 'pencil' && currentTool !== 'eraser'\) \|\| !currentLineId\.current\) \{[\s\S]*?updateLayer\(currentLineId\.current, \{[\s\S]*?\}\)[\s\S]*?\}/,
  mouseMoveReplace
);

// 7. Render shapes in layers.map
const renderShapeCode = `
            } else if (layer.type === 'SHAPE') {
              const { shapeType, stroke, strokeWidth, fill } = layer.content
              const w = layer.width || 0
              const h = layer.height || 0
              
              let ShapeComponent = null
              let shapeProps: any = {
                stroke: stroke || '#000000',
                strokeWidth: strokeWidth || 2,
                fill: fill || 'transparent'
              }

              if (shapeType === 'rect') {
                ShapeComponent = Rect
                shapeProps.width = w
                shapeProps.height = h
              } else if (shapeType === 'ellipse') {
                ShapeComponent = Ellipse
                shapeProps.radiusX = Math.abs(w / 2)
                shapeProps.radiusY = Math.abs(h / 2)
                // Konva ellipse x,y is center, so we shift it
                shapeProps.offsetX = -w / 2
                shapeProps.offsetY = -h / 2
              } else if (shapeType === 'arrow') {
                ShapeComponent = Arrow
                shapeProps.points = [0, 0, w, h]
                shapeProps.pointerLength = 15
                shapeProps.pointerWidth = 15
              }

              if (!ShapeComponent) return null

              return (
                <ShapeComponent
                  key={layer.id}
                  id={\`layer-\${layer.id}\`}
                  x={layer.x}
                  y={layer.y}
                  rotation={layer.rotation || 0}
                  draggable={!layer.is_locked && currentTool === 'pointer'}
                  onDragMove={(e: any) => handleDragMove(e, layer)}
                  onDragEnd={(e: any) => handleDragEnd(e, layer)}
                  onClick={(e: any) => handleSelectLayer(layer, e)}
                  onTap={(e: any) => handleSelectLayer(layer, e)}
                  {...shapeProps}
                />
              )
            } else if (layer.type === 'DRAWING') {`;

code = code.replace(
  /\} else if \(layer\.type === 'DRAWING'\) \{/,
  renderShapeCode
);

fs.writeFileSync(boardPath, code);
console.log('CanvasBoard patched successfully!');
