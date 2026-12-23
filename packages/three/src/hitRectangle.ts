import { type Intersection, Matrix4, type Object3D, Plane, Ray, type Raycaster, Vector3 } from 'three'

/**
 * Adds where a ray meets the rectangle that an object stands for, from its bottom left corner.
 *
 * @internal
 */
export const hitRectangle = (object: Object3D, size: { width: number; height: number }, raycaster: Raycaster, intersects: Intersection[]): void => {
  const ray = new Ray().copy(raycaster.ray).applyMatrix4(new Matrix4().copy(object.matrixWorld).invert())
  const point = ray.intersectPlane(new Plane(new Vector3(0, 0, 1), 0), new Vector3())

  if (point === null || point.x < 0 || point.x > size.width || point.y < 0 || point.y > size.height) return

  point.applyMatrix4(object.matrixWorld)
  const distance = raycaster.ray.origin.distanceTo(point)

  if (distance >= raycaster.near && distance <= raycaster.far) intersects.push({ distance, point, object })
}
