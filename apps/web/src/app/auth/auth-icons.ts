import {
  faArrowRight,
  faCircleCheck,
  faCircleExclamation,
  faCircle,
  faCircleInfo,
  faEnvelope,
  faEnvelopeOpenText,
  faEye,
  faEyeSlash,
  faLock,
  faUser,
} from '@fortawesome/free-solid-svg-icons';

/** Icons used across the sign in, sign up and verify email forms. */
export const AUTH_ICONS = {
  email: faEnvelope,
  lock: faLock,
  user: faUser,
  show: faEye,
  hide: faEyeSlash,
  arrow: faArrowRight,
  ok: faCircleCheck,
  error: faCircleExclamation,
  info: faCircleInfo,
  inbox: faEnvelopeOpenText,
  dot: faCircle,
} as const;
