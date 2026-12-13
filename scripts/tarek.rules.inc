    function tarekVerified() {
      return request.auth != null && request.auth.token.get('email', null) is string
        && request.auth.token.get('email_verified', false) == true;
    }
    function tarekOwner() {
      return tarekVerified() && isOwner();
    }
    function tarekRole(email) {
      return /databases/$(database)/documents/tarek_admins/$(email);
    }
    function tarekEditor() {
      return tarekOwner() || (tarekVerified() && get(tarekRole(request.auth.token.email)).data.email == request.auth.token.email);
    }
    function tarekPostId(id) {
      return id.matches('^([0-9a-f]{12}|site-[0-9a-z]{1,30})$');
    }
    function tarekImage(img) {
      return img is string && img.size() <= 280000
        && img.matches('^data:image/jpeg;base64,[A-Za-z0-9+/]+=*$');
    }
    function tarekImages(imgs) {
      return imgs is list && imgs.size() <= 3 &&
        (imgs.size() < 1 || tarekImage(imgs[0])) &&
        (imgs.size() < 2 || tarekImage(imgs[1])) &&
        (imgs.size() < 3 || tarekImage(imgs[2]));
    }
    function tarekPostShape(d) {
      let keys = ['title','text','cat','video_url','photos'];
      return d.keys().hasAll(keys) && d.keys().hasOnly(keys)
        && d.title is string && d.title.size() > 0 && d.title.size() <= 140
        && d.text is string && d.text.size() <= 12000
        && d.cat in ['أخبار','تعليم','رياضة','مناسبات','ثقافة','دين','فيديو']
        && d.video_url is string && d.video_url.size() <= 1024
        && (d.video_url == '' || d.video_url.matches('^https://(www[.]|m[.])?facebook[.]com/[^\\s]*$'))
        && tarekImages(d.photos);
    }
    match /tarek_admins/{email} {
      allow get: if tarekOwner() || (tarekVerified() && request.auth.token.email == email);
      allow list: if tarekOwner();
      allow create, update: if tarekOwner()
        && request.resource.data.keys().hasOnly(['email'])
        && request.resource.data.email == email && email.size() <= 254;
      allow delete: if tarekOwner();
    }
    match /tarek_posts/{id} {
      allow read: if true;
      allow create, update: if tarekEditor() && tarekPostId(id)
        && !exists(/databases/$(database)/documents/tarek_deleted/$(id))
        && tarekPostShape(request.resource.data);
      allow delete: if tarekOwner();
    }
    match /tarek_deleted/{id} {
      allow read: if true;
      allow create: if tarekEditor() && tarekPostId(id)
        && request.resource.data.keys().hasOnly(['removed'])
        && request.resource.data.removed == true;
      allow delete: if tarekOwner();
    }
