`jolt-simd.js` is JoltPhysics.js 1.1.2 (MIT, github.com/jrouwe/JoltPhysics.js), unchanged except that it was built with `-DENABLE_SIMD=ON`
(emscripten 6.0.13, `-DCMAKE_BUILD_TYPE=Distribution -DBUILD_WASM_COMPAT_ONLY=ON`). The build on npm leaves vector instructions off.
It gives the same results and takes a little over a third of the time. Types come from the npm package.
