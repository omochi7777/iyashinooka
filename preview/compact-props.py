"""Optional offline simplification step for pack-props.mjs. Only changes triangle indices."""
import ctypes as c
import os
import struct
import sys

lib = c.CDLL(os.environ["MESHOPTIMIZER"])
simplify = lib.meshopt_simplifyWithAttributes
size, ptr = c.c_size_t, c.c_void_p
simplify.argtypes = [ptr, ptr, size, ptr, size, size, ptr, size, ptr, size, ptr,
                     size, c.c_float, c.c_uint, ptr]
simplify.restype = size
raw = sys.stdin.buffer.read()
nv, ni, target = struct.unpack_from("<III", raw)
assert len(raw) == 12 + nv * 32 + ni * 4
v = (c.c_float * (nv * 8)).from_buffer_copy(raw, 12)
indices = (c.c_uint * ni).from_buffer_copy(raw, 12 + nv * 32)
assert max(indices) < nv
result = (c.c_uint * ni)()
# UV seams and surface normals matter more than tiny fluctuations in the contour.
weights = (c.c_float * 5)(.011, .011, .011, .23, .23)
n = simplify(result, indices, ni, v, nv, 32, c.byref(v, 12), 32, weights, 5, None,
             target, .0065, 0, None)
assert 0 < n <= ni and n % 3 == 0
sys.stdout.buffer.write(bytes(result)[:n * 4])
