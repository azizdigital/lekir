# Lekir · whisper.cpp untuk Android (transkrip mesyuarat offline).
# Sumber whisper.cpp diambil oleh GitHub Actions ke src/main/cpp/whisper.cpp (lihat .github/workflows/android.yml).
# Disesuaikan dari examples/whisper.android dalam whisper.cpp (MIT).
# Satu pustaka sahaja, untuk cip ARMv8.2 dengan fp16 + dotprod (contoh Kirin 980 dalam Huawei P30).
# Java menyemak /proc/cpuinfo dulu; phone tanpa ciri ini tidak memuatkan pustaka (tiada risiko rosak).
cmake_minimum_required(VERSION 3.10)
project(lekirwhisper C CXX)
set(CMAKE_CXX_STANDARD 17)
set(WHISPER_LIB_DIR ${CMAKE_SOURCE_DIR}/whisper.cpp)

file(READ "${WHISPER_LIB_DIR}/CMakeLists.txt" MAIN_CMAKE_CONTENT)
string(REGEX MATCH "project\\(\"whisper\\.cpp\" VERSION ([0-9]+\\.[0-9]+\\.[0-9]+)\\)" VERSION_MATCH "${MAIN_CMAKE_CONTENT}")
if(CMAKE_MATCH_1)
    set(WHISPER_VERSION ${CMAKE_MATCH_1})
else()
    set(WHISPER_VERSION "unknown")
endif()

set(GGML_CPU_ARM_ARCH "armv8.2-a+fp16+dotprod" CACHE STRING "" FORCE)
set(GGML_NATIVE OFF CACHE BOOL "" FORCE)
# ggml dipaut statik ke dalam liblekirwhisper.so. OpenMP WAJIB hidup: tanpanya penyahkod ~45x lebih perlahan
# (diukur di CI: 600 ms vs 13 ms setiap token). libomp dipaut statik (-static-openmp) supaya tiada libomp.so.
set(BUILD_SHARED_LIBS OFF CACHE BOOL "" FORCE)
set(GGML_OPENMP ON CACHE BOOL "" FORCE)
set(GGML_BACKEND_DL OFF CACHE BOOL "" FORCE)

add_library(lekirwhisper SHARED
    ${WHISPER_LIB_DIR}/src/whisper.cpp
    ${WHISPER_LIB_DIR}/src/aneforge/whisper-aneforge.cpp
    ${CMAKE_SOURCE_DIR}/lekir_whisper.c)
target_compile_definitions(lekirwhisper PUBLIC GGML_USE_CPU)
target_compile_definitions(lekirwhisper PRIVATE WHISPER_VERSION="${WHISPER_VERSION}")
target_compile_options(lekirwhisper PRIVATE -march=armv8.2-a+fp16+dotprod)
if (NOT ${CMAKE_BUILD_TYPE} STREQUAL "Debug")
    target_compile_options(lekirwhisper PRIVATE -O3 -fvisibility=hidden -fvisibility-inlines-hidden -ffunction-sections -fdata-sections)
    target_link_options(lekirwhisper PRIVATE -Wl,--gc-sections -Wl,--exclude-libs,ALL -flto)
endif()

include(FetchContent)
FetchContent_Declare(ggml SOURCE_DIR ${WHISPER_LIB_DIR}/ggml)
FetchContent_MakeAvailable(ggml)

find_library(LOG_LIB log)
target_link_libraries(lekirwhisper ${LOG_LIB} android ggml)
target_link_options(lekirwhisper PRIVATE -fopenmp -static-openmp)

target_include_directories(lekirwhisper PRIVATE
    ${WHISPER_LIB_DIR}
    ${WHISPER_LIB_DIR}/src
    ${WHISPER_LIB_DIR}/include
    ${WHISPER_LIB_DIR}/ggml/include
    ${WHISPER_LIB_DIR}/ggml/src
    ${WHISPER_LIB_DIR}/ggml/src/ggml-cpu)
