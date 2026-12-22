import { useCallback, useEffect, useState } from "react";
import type { Swiper as SwiperInstance } from "swiper";

/**
 * Fade sliders stack every slide in the same spot, so native lazy loading
 * treats them all as visible and downloads the whole gallery at once. This
 * hook only lets the current and next images load, and stops autoplay while
 * the slider is off screen so that unseen slides are never requested.
 */
export function useSliderImages(count: number) {
  const [swiper, setSwiper] = useState<SwiperInstance | null>(null);
  const [requested, setRequested] = useState<ReadonlySet<number>>(
    () => new Set([0, 1]),
  );

  const request = useCallback(
    (indexes: number[]) => {
      if (count === 0) return;
      const wrapped = indexes.map((index) => (index + count) % count);
      setRequested((previous) =>
        wrapped.every((index) => previous.has(index))
          ? previous
          : new Set([...previous, ...wrapped]),
      );
    },
    [count],
  );

  const onRealIndexChange = useCallback(
    ({ realIndex }: SwiperInstance) => request([realIndex, realIndex + 1]),
    [request],
  );

  // The previous image is only needed once a visitor starts navigating
  const requestPrevious = useCallback(() => {
    if (swiper) request([swiper.realIndex - 1]);
  }, [request, swiper]);

  useEffect(() => {
    if (!swiper || swiper.destroyed) return;
    let stoppedOffScreen = false;

    const observer = new IntersectionObserver(([entry]) => {
      if (swiper.destroyed) return;
      if (!entry.isIntersecting && swiper.autoplay.running) {
        swiper.autoplay.stop();
        stoppedOffScreen = true;
      } else if (entry.isIntersecting && stoppedOffScreen) {
        swiper.autoplay.start();
        stoppedOffScreen = false;
      }
    });

    observer.observe(swiper.el);
    return () => observer.disconnect();
  }, [swiper]);

  return {
    shouldLoad: (index: number) => requested.has(index),
    requestPrevious,
    swiperEvents: {
      onSwiper: setSwiper,
      onRealIndexChange,
      onTouchStart: requestPrevious,
    },
  };
}
