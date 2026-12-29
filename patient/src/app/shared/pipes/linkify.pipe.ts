import { Pipe, PipeTransform } from '@angular/core';
import { linkify } from './linkify';

@Pipe({
  name: 'linkify',
  standalone: false
})
export class LinkifyPipe implements PipeTransform {
  // Returns a plain string on purpose: [innerHTML] then goes through Angular's
  // sanitizer. Do not wrap it in bypassSecurityTrustHtml, messages are untrusted.
  transform(text: string): string {
    return text ? linkify(text) : text;
  }
}
