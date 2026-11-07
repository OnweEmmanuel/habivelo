import { ChangeDetectionStrategy, Component } from '@angular/core';
import {
  faArrowRight,
  faBell,
  faCalendarCheck,
  faCircleCheck,
  faCoins,
  faCopy,
  faFileSignature,
  faLink,
  faLock,
  faMobileScreen,
  faScrewdriverWrench,
} from '@fortawesome/free-solid-svg-icons';

import { FaIcon } from '../../shared/fa-icon';

@Component({
  selector: 'app-landing-features',
  imports: [FaIcon],
  templateUrl: './landing-features.html',
  styleUrl: './landing-features.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LandingFeatures {
  protected readonly icons = {
    rent: faCalendarCheck,
    bell: faBell,
    repair: faScrewdriverWrench,
    lease: faFileSignature,
    link: faLink,
    copy: faCopy,
    sent: faCircleCheck,
    arrow: faArrowRight,
  };

  protected readonly extras = [
    { icon: faCoins, title: 'Your currency', text: 'Naira, cedi, pound or any other' },
    { icon: faMobileScreen, title: 'Works on your phone', text: 'Check rent from anywhere' },
    { icon: faLock, title: 'Private by default', text: 'Only you see your records' },
  ] as const;
}
