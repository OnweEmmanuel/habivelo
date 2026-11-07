@props(['url'])
{{-- Brand lockup built from table cells so it renders without images in every client. --}}
<tr>
<td class="header">
<a href="{{ $url }}" class="brand-link" style="display: inline-block; text-decoration: none;">
<table cellpadding="0" cellspacing="0" role="presentation">
<tr>
<td class="brand-mark" width="34" height="34" align="center" valign="middle" bgcolor="#EF233C">H</td>
<td class="brand-name">{{ strtoupper(trim(strip_tags($slot)) ?: 'Habivelo') }}</td>
</tr>
</table>
</a>
</td>
</tr>
