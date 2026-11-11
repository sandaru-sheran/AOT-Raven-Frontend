import { Component } from '@angular/core';
import { OperationView } from '../operation/operation.component';

@Component({
  selector: 'app-raven-core',
  standalone: true,
  imports: [OperationView],
  templateUrl: './raven-core.component.html'
})
export class RavenCoreView {}
