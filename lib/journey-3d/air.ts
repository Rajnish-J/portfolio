/* Two changes to how three draws every material here, both so that nothing ever pops:

   - Mist is measured from the lens itself, not along the way it points, so turning the camera
     never thickens or clears it.
   - The sun's shadows cover a square around the traveller. They fade toward its edges, where they
     would otherwise begin along a line.

   Imported for its effect, before any material is made. */

import { ShaderChunk } from 'three'

const change = (chunk: 'fog_vertex' | 'shadowmap_pars_fragment', from: string, to: string) => {
  ShaderChunk[chunk] = ShaderChunk[chunk].split(from).join(to)
}

change('fog_vertex', '- mvPosition.z', 'length( mvPosition.xyz )')
change(
  'shadowmap_pars_fragment',
  'return mix( 1.0, shadow, shadowIntensity );',
  `vec2 rim = smoothstep( 0.0, 0.16, shadowCoord.xy ) * smoothstep( 0.0, 0.16, 1.0 - shadowCoord.xy );
   return mix( 1.0, shadow, shadowIntensity * rim.x * rim.y );`,
)
