import React, { useRef, useState, useMemo, useEffect } from 'react';
import { View, StyleSheet, PanResponder, Text, Animated, Dimensions, ActivityIndicator } from 'react-native';
import { Image as ExpoImage } from 'expo-image';
import { WebView } from 'react-native-webview';
import { BASE_URL } from '../api/config';
import { useTheme } from '../context/ThemeContext';

const { width } = Dimensions.get('window');

const PX_PER_FRAME = 16;

/**
 * Full-sphere interactive 360° 3D product viewer: drag in any direction
 * (left/right/up/down) to inspect all sides, top, and bottom of the model.
 * Falls back to drag-only turntable frames if no GLB is available.
 */
const Shoe360Viewer = ({
  productId,
  poster,
  hasGlb = false,
  frames = [],
  height,
  onInteractionChange,
}) => {
  const { colors } = useTheme();
  const s = useMemo(() => makeStyles(colors), [colors]);

  const [useFallback, setUseFallback] = useState(!hasGlb || !productId);
  const [modelLoaded, setModelLoaded] = useState(false);
  const [loadProgress, setLoadProgress] = useState(0);
  const [interacted, setInteracted] = useState(false);
  const hintOpacity = useRef(new Animated.Value(1)).current;

  // Fallback drag-only turntable state (used only if GLB is unavailable/fails)
  const [index, setIndex] = useState(0);
  const [framesReady, setFramesReady] = useState(false);
  const startIndexRef = useRef(0);
  const indexRef = useRef(0);
  indexRef.current = index;
  const frameCount = frames.length;

  useEffect(() => {
    setUseFallback(!hasGlb || !productId);
    setModelLoaded(false);
    setLoadProgress(0);
    setInteracted(false);
    hintOpacity.setValue(1);
    setIndex(0);
  }, [productId, hasGlb, hintOpacity]);

  // Always unlock parent ScrollView if this viewer unmounts mid-drag.
  useEffect(() => () => { onInteractionChange?.(false); }, [onInteractionChange]);

  useEffect(() => {
    if (!useFallback || !frameCount) return;
    setFramesReady(false);
    ExpoImage.prefetch(frames, { cachePolicy: 'memory-disk' })
      .catch(() => {})
      .finally(() => setFramesReady(true));
  }, [useFallback, frames, frameCount]);

  const markInteracted = () => {
    if (!interacted) {
      setInteracted(true);
      Animated.timing(hintOpacity, { toValue: 0, duration: 250, useNativeDriver: true }).start();
    }
  };

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) =>
          framesReady && Math.abs(g.dx) > Math.abs(g.dy) && Math.abs(g.dx) > 4,
        onPanResponderGrant: () => {
          startIndexRef.current = indexRef.current;
          markInteracted();
        },
        onPanResponderMove: (_, g) => {
          if (!frameCount) return;
          const delta = Math.round(g.dx / PX_PER_FRAME);
          let next = (startIndexRef.current + delta) % frameCount;
          if (next < 0) next += frameCount;
          setIndex(next);
        },
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [frameCount, interacted, framesReady]
  );

  const handleWebMessage = (event) => {
    try {
      const msg = JSON.parse(event.nativeEvent.data);
      if (msg.type === 'progress') {
        setLoadProgress(Number(msg.progress) || 0);
      } else if (msg.type === 'loaded') {
        setModelLoaded(true);
        setLoadProgress(100);
      } else if (msg.type === 'dragStart') {
        markInteracted();
        onInteractionChange?.(true);
      } else if (msg.type === 'dragEnd') {
        onInteractionChange?.(false);
      } else if (msg.type === 'error') {
        onInteractionChange?.(false);
        if (frameCount > 0) setUseFallback(true);
      }
    } catch {}
  };

  if (useFallback) {
    if (!frameCount) return null;
    return (
      <View style={[s.wrap, height ? { height } : null]} {...panResponder.panHandlers}>
        <ExpoImage
          source={frames[index]}
          style={s.image}
          contentFit="contain"
          cachePolicy="memory-disk"
          transition={0}
        />

        {!framesReady && (
          <View style={s.loadingOverlay} pointerEvents="none">
            <ActivityIndicator size="small" color={colors.accentGold} />
          </View>
        )}

        <View style={s.badge}>
          <Text style={s.badgeText}>360°</Text>
        </View>

        <Animated.View style={[s.hint, { opacity: hintOpacity }]} pointerEvents="none">
          <Text style={s.hintText}>↔ DRAG TO SPIN</Text>
        </Animated.View>
      </View>
    );
  }

  const viewerUrl = `${BASE_URL}/viewer3d?productId=${encodeURIComponent(productId)}&bg=${encodeURIComponent(colors.bgCard)}`;

  return (
    <View
      style={[s.wrap, height ? { height } : null]}
      onTouchStart={() => onInteractionChange?.(true)}
      onTouchEnd={() => onInteractionChange?.(false)}
      onTouchCancel={() => onInteractionChange?.(false)}
    >
      <WebView
        source={{
          uri: viewerUrl,
          headers: { 'ngrok-skip-browser-warning': 'true' },
        }}
        style={s.webview}
        originWhitelist={['*']}
        javaScriptEnabled
        domStorageEnabled
        scrollEnabled={false}
        bounces={false}
        overScrollMode="never"
        nestedScrollEnabled={false}
        allowsInlineMediaPlayback
        onMessage={handleWebMessage}
        onError={() => {
          onInteractionChange?.(false);
          if (frameCount > 0) setUseFallback(true);
        }}
      />

      {!modelLoaded && (
        <View style={[s.posterOverlay, { backgroundColor: colors.bgCard }]} pointerEvents="none">
          {!!poster && (
            <ExpoImage
              source={poster}
              style={s.posterImage}
              contentFit="contain"
              cachePolicy="memory-disk"
            />
          )}
          <View style={s.loadingPill}>
            <ActivityIndicator size="small" color={colors.accentGold} />
            <Text style={s.loadingText}>
              {loadProgress > 0 && loadProgress < 100
                ? `LOADING 3D… ${loadProgress}%`
                : 'LOADING 3D…'}
            </Text>
          </View>
        </View>
      )}

      <View style={s.badge} pointerEvents="none">
        <Text style={s.badgeText}>360°</Text>
      </View>

      {modelLoaded && (
        <Animated.View style={[s.hint, { opacity: hintOpacity }]} pointerEvents="none">
          <Text style={s.hintText}>✥ DRAG ANYWHERE TO ROTATE 360°</Text>
        </Animated.View>
      )}
    </View>
  );
};

const makeStyles = (colors) => StyleSheet.create({
  wrap: {
    width,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.bgCard,
    overflow: 'hidden',
  },
  webview: {
    width,
    flex: 1,
    backgroundColor: 'transparent',
  },
  image: {
    width: '80%',
    height: '75%',
  },
  posterOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
  },
  posterImage: {
    width: '75%',
    height: '70%',
    opacity: 0.45,
  },
  loadingPill: {
    position: 'absolute',
    bottom: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(0,0,0,0.7)',
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: 20,
  },
  loadingText: {
    color: colors.textPrimary,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
  },
  badge: {
    position: 'absolute',
    top: 14,
    left: 14,
    backgroundColor: 'rgba(0,0,0,0.55)',
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 20,
  },
  badgeText: {
    color: colors.accentGold,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.5,
  },
  hint: {
    position: 'absolute',
    bottom: 20,
    alignSelf: 'center',
    backgroundColor: 'rgba(0,0,0,0.6)',
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderRadius: 20,
  },
  hintText: {
    color: colors.textPrimary,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
  },
});

export default Shoe360Viewer;
